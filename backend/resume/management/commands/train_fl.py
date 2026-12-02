"""
Management command to train SkillMatch-FL: Centralized, FedAvg, or FedAvg with Differential Privacy.

Usage:
    python manage.py train_fl --mode central
    python manage.py train_fl --mode fedavg --rounds 10 --epochs 3 --alpha 0.5
    python manage.py train_fl --mode fedavg_dp --rounds 10 --clip 1.0 --noise 0.5
    python manage.py train_fl --mode fedavg --poison --defense median
"""

import sys
from django.core.management.base import BaseCommand
from resume.models import TrainingRun, RoundMetric
from resume.ml.federated import FederatedTrainer


class Command(BaseCommand):
    help = "Execute a SkillMatch-FL training run (central, fedavg, fedavg_dp, or fedavg_ldp)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--mode",
            type=str,
            default="fedavg",
            choices=["central", "fedavg", "fedavg_dp", "fedavg_ldp"],
            help="Training mode: central, fedavg, fedavg_dp, or fedavg_ldp",
        )
        parser.add_argument(
            "--rounds",
            type=int,
            default=8,
            help="Number of federated communication rounds (or central evaluation intervals)",
        )
        parser.add_argument(
            "--epochs",
            type=int,
            default=4,
            help="Local epochs per round on each client",
        )
        parser.add_argument(
            "--alpha",
            type=float,
            default=0.5,
            help="Dirichlet distribution alpha for non-IID label skew (default: 0.5)",
        )
        parser.add_argument(
            "--lr",
            type=float,
            default=1.5,
            help="Learning rate for local SGD updates (default: 1.5)",
        )
        parser.add_argument(
            "--mu",
            type=float,
            default=0.0,
            help="FedProx proximal regularization mu (default: 0.0)",
        )
        parser.add_argument(
            "--fraction",
            type=float,
            default=1.0,
            help="Fraction of clients sampled per round (default: 1.0)",
        )
        parser.add_argument(
            "--clip",
            type=float,
            default=1.5,
            help="L2 update clipping threshold for DP modes (default: 1.5)",
        )
        parser.add_argument(
            "--noise",
            type=float,
            default=0.4,
            help="Gaussian noise multiplier for DP modes (default: 0.4)",
        )
        parser.add_argument(
            "--defense",
            type=str,
            default="fedavg",
            choices=["fedavg", "median", "trimmed_mean"],
            help="Server aggregation defense: fedavg, median, or trimmed_mean",
        )
        parser.add_argument(
            "--poison",
            action="store_true",
            help="Simulate a Byzantine malicious client executing model update poisoning",
        )
        parser.add_argument(
            "--data",
            type=str,
            default=None,
            help="Path to custom CSV dataset",
        )
        parser.add_argument(
            "--name",
            type=str,
            default="",
            help="Optional label/name for this training run",
        )

    def handle(self, *args, **options):
        mode = options["mode"]
        rounds = options["rounds"]
        epochs = options["epochs"]
        alpha = options["alpha"]
        lr = options["lr"]
        mu = options["mu"]
        fraction = options["fraction"]
        clip = options["clip"]
        noise = options["noise"]
        defense = options["defense"]
        is_poisoned = options["poison"]
        data_path = options["data"]
        custom_name = options["name"] or f"SkillMatch-FL [{mode.upper()}] R={rounds} E={epochs} a={alpha}"

        self.stdout.write(self.style.SUCCESS("=" * 70))
        self.stdout.write(self.style.SUCCESS("[START] Initializing SkillMatch-FL Training Run"))
        self.stdout.write(f"   Mode: {mode.upper()}")
        self.stdout.write(f"   Rounds: {rounds} | Local Epochs: {epochs} | LR: {lr} | FedProx mu: {mu} | q={fraction}")
        self.stdout.write(f"   Non-IID Dirichlet Alpha: {alpha}")
        self.stdout.write(f"   Defense: {defense.upper()} | Poisoning: {'ENABLED (Client 0 Malicious)' if is_poisoned else 'DISABLED'}")
        if mode in ("fedavg_dp", "fedavg_ldp"):
            self.stdout.write(f"   Differential Privacy: L2 Clip={clip}, Noise Multiplier={noise}")
        self.stdout.write(self.style.SUCCESS("=" * 70))

        # 1. Create DB record
        is_dp_mode = mode in ("fedavg_dp", "fedavg_ldp")
        run_record = TrainingRun.objects.create(
            name=custom_name,
            mode=mode,
            status="running",
            rounds=rounds,
            local_epochs=epochs,
            dirichlet_alpha=alpha,
            learning_rate=lr,
            proximal_mu=mu,
            clip_norm=clip if is_dp_mode else None,
            noise_multiplier=noise if is_dp_mode else None,
            defense=defense,
            is_poisoned=is_poisoned,
        )

        # 2. Setup callback for round metrics
        def round_callback(metric_entry):
            RoundMetric.objects.create(
                run=run_record,
                round_num=metric_entry["round_num"],
                train_loss=metric_entry["train_loss"],
                test_loss=metric_entry["test_loss"],
                test_accuracy=metric_entry["test_accuracy"],
                test_macro_f1=metric_entry["test_macro_f1"],
            )
            self.stdout.write(
                f"   [Round {metric_entry['round_num']:02d}/{rounds:02d}] "
                f"Train Loss: {metric_entry['train_loss']:.4f} | "
                f"Test Loss: {metric_entry['test_loss']:.4f} | "
                f"Acc: {metric_entry['test_accuracy'] * 100:.1f}% | "
                f"Macro-F1: {metric_entry['test_macro_f1']:.4f}"
            )

        try:
            trainer = FederatedTrainer(
                data_path=data_path,
                mode=mode,
                rounds=rounds,
                local_epochs=epochs,
                learning_rate=lr,
                client_fraction=fraction,
                dirichlet_alpha=alpha,
                proximal_mu=mu,
                clip_norm=clip,
                noise_multiplier=noise,
                defense=defense,
                is_poisoned=is_poisoned,
            )

            result = trainer.run_training(round_callback=round_callback)

            # Update DB record with final outcomes
            run_record.status = "completed"
            run_record.final_accuracy = result["final_accuracy"]
            run_record.final_macro_f1 = result["final_macro_f1"]
            run_record.per_class_report = result["per_class_report"]
            run_record.client_distributions = result["client_distributions"]
            run_record.training_time_seconds = result["training_time_seconds"]
            run_record.epsilon = result["epsilon"]
            run_record.rdp_epsilon = result.get("rdp_epsilon")
            run_record.delta = result["delta"]
            run_record.model_weights = result["serialized_weights"]
            run_record.save()

            self.stdout.write(self.style.SUCCESS("-" * 70))
            self.stdout.write(self.style.SUCCESS(f"[SUCCESS] Training Complete (Run ID: {run_record.id})"))
            self.stdout.write(f"   Final Accuracy : {run_record.final_accuracy * 100:.2f}%")
            self.stdout.write(f"   Final Macro-F1 : {run_record.final_macro_f1:.4f}")
            self.stdout.write(f"   Training Time  : {run_record.training_time_seconds:.2f}s")
            if run_record.epsilon is not None:
                self.stdout.write(f"   DP Guarantee   : (eps = {run_record.epsilon:.2f}, delta = {run_record.delta})")
            self.stdout.write(self.style.SUCCESS("=" * 70))

        except Exception as exc:
            run_record.status = "failed"
            run_record.save()
            self.stderr.write(self.style.ERROR(f"[ERROR] Training failed: {exc}"))
            raise exc
