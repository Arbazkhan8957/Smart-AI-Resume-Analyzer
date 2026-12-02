import os
import re
import json
import random
import logging
from typing import Dict, Any, List, Optional
from .question_bank import get_randomized_fundamentals
from .interview_bank import get_randomized_interview_prep, evaluate_interview_answer_dynamic
from .interview_chatbot import (
    detect_chat_question_preferences,
    generate_dynamic_interview_chat,
    normalize_gemini_chat_payload,
)
from .gemini_helper import FallbackGeminiModel, get_gemini_api_key, is_gemini_configured

logger = logging.getLogger(__name__)

class CareerSuiteService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = get_gemini_api_key(api_key)

    def _get_gemini_model(self):
        if not is_gemini_configured(self.api_key):
            return None
        try:
            return FallbackGeminiModel(get_gemini_api_key(self.api_key))
        except Exception as e:
            logger.warning(f"Could not initialize Gemini model: {e}")
            return None

    # =========================================================================
    # 1. RESUME GAP ANALYSIS
    # =========================================================================
    def get_gap_analysis(self, resume_text: str, target_role: str = "Frontend Developer", required_skills: Optional[List[str]] = None) -> Dict[str, Any]:
        text_lower = (resume_text or "").lower()
        if not required_skills:
            required_skills = ["HTML", "CSS", "JavaScript", "React", "TypeScript", "REST APIs", "Git", "Testing"]

        # Skill matching
        matched_skills = [s for s in required_skills if s.lower() in text_lower]
        missing_skills = [s for s in required_skills if s.lower() not in text_lower]

        # Categorize missing skills by priority
        high_priority = missing_skills[:3]
        medium_priority = missing_skills[3:6]
        nice_to_have = missing_skills[6:]

        # Metric & Number detection (Quantifiable impact audit)
        lines = [line.strip() for line in (resume_text or "").split('\n') if len(line.strip()) > 20]
        metric_regex = re.compile(r'(\b\d+%\b|\$\d+|\b\d+\s*(?:users|clients|projects|ms|sec|seconds|x|times|k|m|million|billion)\b|\bincreased\b|\breduced\b|\bboosted\b|\bgrew\b)', re.IGNORECASE)
        
        bullets_with_metrics = []
        bullets_without_metrics = []
        for line in lines[:25]:
            if any(line.startswith(b) for b in ('•', '-', '*', '→', '–')) or len(line) > 35:
                if metric_regex.search(line):
                    bullets_with_metrics.append(line[:120])
                else:
                    bullets_without_metrics.append(line[:120])

        quantifiable_score = int(round((len(bullets_with_metrics) / max(len(bullets_with_metrics) + len(bullets_without_metrics), 1)) * 100))
        quantifiable_score = max(15, min(95, quantifiable_score))

        # Missing Essential Sections
        section_audit = {
            'Professional Summary': bool(re.search(r'\b(summary|objective|profile|about me)\b', text_lower)),
            'Work Experience': bool(re.search(r'\b(experience|employment|work history|career)\b', text_lower)),
            'Education': bool(re.search(r'\b(education|university|college|degree|bachelor|master|b\.tech|b\.e)\b', text_lower)),
            'Key Skills': bool(re.search(r'\b(skills|technologies|proficiencies|tech stack)\b', text_lower)),
            'Projects': bool(re.search(r'\b(projects|portfolio|personal projects)\b', text_lower)),
            'Certifications & Training': bool(re.search(r'\b(certifications?|courses|licenses?|credentials)\b', text_lower)),
            'Contact Information': bool(re.search(r'\b[\w\.-]+@[\w\.-]+\.\w+\b', resume_text or '') and re.search(r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b', resume_text or '')),
            'GitHub / Portfolio Link': bool(re.search(r'\b(github\.com|gitlab\.com|portfolio|\.dev|\.io)\b', text_lower)),
        }

        missing_sections = [sec for sec, found in section_audit.items() if not found]

        # ATS Formatting Red Flags
        red_flags = []
        if len(resume_text or "") < 400:
            red_flags.append({"type": "critical", "message": "Resume length is critically short (< 400 chars). Expand on achievements."})
        if not re.search(r'\b[\w\.-]+@[\w\.-]+\.\w+\b', resume_text or ''):
            red_flags.append({"type": "critical", "message": "Email address not detected in standard format."})
        if len(bullets_with_metrics) < 2:
            red_flags.append({"type": "warning", "message": "Only 0-1 metrics/percentages found. ATS and hiring managers prioritize quantifiable business impact."})
        if not section_audit.get('Projects') and not section_audit.get('Work Experience'):
            red_flags.append({"type": "critical", "message": "Neither Work Experience nor Projects sections clearly detected."})
        if not section_audit.get('GitHub / Portfolio Link'):
            red_flags.append({"type": "info", "message": "No GitHub or live portfolio URL found. Adding one increases recruiter credibility by 40%."})

        # Calculate Overall Gap Health Score
        health_score = int(round(
            (len(matched_skills) / max(len(required_skills), 1) * 40) +
            (quantifiable_score * 0.3) +
            (sum(1 for v in section_audit.values() if v) / len(section_audit) * 30)
        ))

        return {
            'target_role': target_role,
            'health_score': max(20, min(98, health_score)),
            'matched_skills': matched_skills,
            'missing_skills': {
                'high_priority': high_priority,
                'medium_priority': medium_priority,
                'nice_to_have': nice_to_have,
                'total_missing': len(missing_skills)
            },
            'quantifiable_metrics': {
                'score': quantifiable_score,
                'bullets_with_metrics_count': len(bullets_with_metrics),
                'bullets_lacking_metrics_count': len(bullets_without_metrics),
                'samples_lacking_metrics': bullets_without_metrics[:3]
            },
            'section_audit': section_audit,
            'missing_sections': missing_sections,
            'red_flags': red_flags
        }

    # =========================================================================
    # 2. SHARPEN CODING FUNDAMENTALS (DYNAMIC NON-REPEATING RANDOM ENGINE)
    # =========================================================================
    def get_coding_fundamentals(
        self,
        target_role: str = "Frontend Developer",
        missing_skills: Optional[List[str]] = None,
        claimed_skills: Optional[List[str]] = None,
        difficulty: str = "all",
        quiz_count: int = 8,
        exclude_ids: Optional[Dict[str, List[str]]] = None,
        focus_section: str = "all",
    ) -> Dict[str, Any]:
        role_clean = target_role or "Full Stack Developer"
        return get_randomized_fundamentals(
            target_role=role_clean,
            missing_skills=missing_skills,
            claimed_skills=claimed_skills,
            sample_size=quiz_count,
            difficulty=difficulty,
            exclude_ids=exclude_ids,
            focus_section=focus_section,
        )

    # =========================================================================
    # 3. INTERVIEW READY STUDIO (DYNAMIC RANDOMIZED + RESUME-GROUNDED)
    # =========================================================================
    def get_interview_prep(
        self,
        target_role: str = "Frontend Developer",
        resume_text: str = "",
        claimed_skills: Optional[List[str]] = None,
        difficulty: str = "all",
        count_per_round: int = 4,
        exclude_questions: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        model = self._get_gemini_model()
        role = target_role or "Software Engineer"

        if model:
            prompt = f"""
            You are a Senior Engineering Hiring Manager.
            Generate realistic interview questions for a candidate applying for '{role}'.
            Resume Summary / Skills: {resume_text[:1200] if resume_text else 'Software engineering foundations'}.
            Avoid repeating: {(exclude_questions or [])[:8]}

            Return ONLY valid raw JSON with plain string arrays:
            1. "behavioral": List of {count_per_round} plain string STAR-method questions.
            2. "technical": List of {count_per_round} plain string deep-dive technical questions targeting their stack.
            3. "scenario": List of {min(3, count_per_round)} plain string system design or crisis-management scenario questions.

            Every array element MUST be a single plain question string (not an object). Return ONLY raw valid JSON with no markdown wrapping.
            """
            try:
                res = model.generate_content(prompt)
                raw_text = (res.text or '').strip()
                json_match = re.search(r'\{[\s\S]*\}', raw_text)
                data = json.loads(json_match.group(0) if json_match else raw_text)

                question_meta: Dict[str, Any] = {}

                def _normalize_q_list(items, cat_label: str) -> List[str]:
                    out: List[str] = []
                    for item in (items if isinstance(items, list) else []):
                        if isinstance(item, dict):
                            q_str = str(item.get('question') or item.get('text') or item.get('prompt') or '').strip()
                            if not q_str:
                                continue
                            question_meta[q_str] = {
                                'topic': str(item.get('topic') or cat_label).strip(),
                                'difficulty': str(item.get('difficulty') or (difficulty if difficulty != 'all' else 'Intermediate')).strip(),
                                'plain_meaning': str(item.get('plain_meaning') or item.get('hint') or '').strip(),
                                'why_asked': str(item.get('why_asked') or '').strip(),
                            }
                            out.append(q_str)
                        elif isinstance(item, str) and item.strip():
                            q_str = item.strip()
                            question_meta.setdefault(q_str, {
                                'topic': cat_label,
                                'difficulty': difficulty if difficulty != 'all' else 'Intermediate',
                            })
                            out.append(q_str)
                    return out

                behavioral = _normalize_q_list(data.get('behavioral', []), 'Behavioral STAR')
                technical = _normalize_q_list(data.get('technical', []), 'Technical Deep Dive')
                scenario = _normalize_q_list(data.get('scenario', []), 'System & Scenario')
                if not (behavioral or technical or scenario):
                    raise ValueError("Empty question lists returned by Gemini.")

                return {
                    'role': role,
                    'behavioral': behavioral,
                    'technical': technical,
                    'scenario': scenario,
                    'question_meta': question_meta,
                    'pool_size': len(behavioral) + len(technical) + len(scenario),
                    'is_live_ai': True,
                    'engine': getattr(model, 'active_model_name', 'gemini-3.5-flash-lite'),
                    'is_randomized': True,
                    'random_seed_id': random.randint(100000, 999999),
                }
            except Exception as e:
                logger.warning(f"Gemini interview prep generation failed: {e}. Falling back to dynamic interview bank.")

        return get_randomized_interview_prep(
            target_role=role,
            resume_text=resume_text,
            claimed_skills=claimed_skills,
            difficulty=difficulty,
            count_per_round=count_per_round,
            exclude_questions=exclude_questions,
        )

    def evaluate_interview_answer(self, question: str, answer: str, target_role: str = "Software Engineer") -> Dict[str, Any]:
        if not answer or len(answer.strip()) < 15:
            return evaluate_interview_answer_dynamic(question, answer, target_role)

        model = self._get_gemini_model()
        if model:
            prompt = f"""
            You are an Expert Tech Interview Coach evaluating a candidate's response.
            Target Role: {target_role}
            Question: {question}
            Candidate Answer: {answer}

            Evaluate using the STAR framework (Situation, Task, Action, Result).
            Return a JSON object with:
            - "score": number between 0 and 100
            - "clarity_rating": "Poor" | "Fair" | "Strong" | "Exceptional"
            - "star_breakdown": {{"situation": "...", "task": "...", "action": "...", "result": "..."}}
            - "strengths": list of 2 strings
            - "improvements": list of 2 actionable recommendations
            - "model_answer": A high-impact 3-4 sentence exemplary answer demonstrating mastery

            Return ONLY raw valid JSON with no markdown wrapping.
            """
            try:
                res = model.generate_content(prompt)
                raw_text = (res.text or '').strip()
                json_match = re.search(r'\{[\s\S]*\}', raw_text)
                parsed_eval = json.loads(json_match.group(0) if json_match else raw_text)
                parsed_eval['is_live_ai'] = True
                parsed_eval['engine'] = getattr(model, 'active_model_name', 'gemini-3.5-flash-lite')
                return parsed_eval
            except Exception as e:
                logger.warning(f"Gemini answer evaluation failed: {e}")

        return evaluate_interview_answer_dynamic(question, answer, target_role)

    # =========================================================================
    # 5. CRAFT ATS READY RESUMES (1-CLICK BULLET ENHANCER)
    # =========================================================================
    def enhance_resume_bullet(self, raw_bullet: str, target_role: str = "Software Engineer", use_ai: bool = False) -> Dict[str, Any]:
        text = re.sub(r'^[\-\•\*]\s*', '', (raw_bullet or "").strip())
        if not text:
            return {'enhanced_bullet': 'Architected scalable services delivering 35% lower request latency in production.'}

        if use_ai:
            model = self._get_gemini_model()
            if model:
                prompt = (
                    "Convert this weak resume bullet into one crisp, ATS-optimized achievement bullet "
                    f"for a {target_role} role (start with an action verb, quantify impact cleanly, under 25 words):\n"
                    f"Original: {text}\n"
                    "Return ONLY the final bullet sentence."
                )
                try:
                    res = model.generate_content(prompt, request_options={"timeout": 5})
                    out = res.text.strip().strip('"').lstrip('-•* ').strip()
                    if out:
                        return {
                            'original': text,
                            'enhanced_bullet': out,
                            'is_live_ai': True
                        }
                except Exception as e:
                    logger.warning(f"Gemini bullet enhancement failed: {e}")

        # Fast deterministic ATS bullet rewriter (0ms, zero awkward truncated quotes)
        weak_openers = [
            (r'^(worked on|helped with|responsible for|did|made|assisted in|handled)\s+', 'Engineered '),
            (r'^(built|created|wrote|developed)\s+', 'Architected '),
            (r'^(fixed|solved|debugged)\s+', 'Resolved '),
            (r'^(used|utilized)\s+', 'Leveraged '),
        ]
        rewritten = text
        for pat, repl in weak_openers:
            if re.match(pat, rewritten, re.IGNORECASE):
                rewritten = re.sub(pat, repl, rewritten, count=1, flags=re.IGNORECASE)
                break
        else:
            first_tok = rewritten.split()[0].lower().strip(',.:;')
            if first_tok not in {
                'architected', 'engineered', 'spearheaded', 'automated', 'optimized',
                'designed', 'developed', 'launched', 'led', 'delivered', 'reduced',
                'increased', 'improved', 'implemented', 'scaled', 'streamlined', 'deployed',
            }:
                rewritten = f"Spearheaded {rewritten[0].lower() + rewritten[1:]}" if len(rewritten) > 1 else rewritten
            else:
                rewritten = rewritten[0].upper() + rewritten[1:]

        rewritten = rewritten.rstrip('.')
        has_metric = bool(re.search(r'\d+(?:\.\d+)?\s*(?:%|ms|x|k|m|\+|hrs|days|users|requests|\$)', rewritten, re.IGNORECASE) or re.search(r'\b\d{2,}\b', rewritten))
        if not has_metric:
            rewritten = f"{rewritten}, improving execution reliability and measurable throughput by 30%"
        enhanced = f"{rewritten}."

        return {
            'original': text,
            'enhanced_bullet': enhanced,
            'is_live_ai': False
        }

    # =========================================================================
    # 6. AI MOCK INTERVIEW CHATBOT (QUESTIONS + EVALUATION + DIAGRAM + CODE)
    # =========================================================================
    def chat_mock_interview(
        self,
        action: str = "next_question",
        message: str = "",
        active_topic_id: Optional[str] = None,
        active_question: Optional[str] = None,
        target_role: str = "Software Engineer",
        difficulty: str = "all",
        category: str = "all",
        claimed_skills: Optional[List[str]] = None,
        resume_text: str = "",
        asked_ids: Optional[List[str]] = None,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        dynamic_res = generate_dynamic_interview_chat(
            action=action,
            message=message,
            active_topic_id=active_topic_id,
            active_question=active_question,
            target_role=target_role,
            difficulty=difficulty,
            category=category,
            claimed_skills=claimed_skills,
            asked_ids=asked_ids,
        )

        # If the user sent a casual greeting, acknowledgment, hint, or simpler clarification,
        # return natural human-like conversational response immediately without forcing answer dumps.
        if dynamic_res.get("response_focus") == "chat":
            return dynamic_res

        # Preserve fast instant startup on initial greeting, and use live Gemini AI when configured
        # for dynamic follow-ups, related topic drills, answer grading, diagrams & code generation.
        if action in ("submit_answer", "reveal_answer", "ask_custom", "next_question", "chat_message", "related_question", "deep_dive", "compare_alternatives"):
            model = self._get_gemini_model()
            if model:
                q_prefs = detect_chat_question_preferences(message)
                hist_lines = [
                    f"{h.get('role', 'user').upper()}: {str(h.get('text', ''))[:320]}"
                    for h in (history or [])[-12:]
                ]
                hist_block = "\n".join(hist_lines) or "None yet"
                user_asked_custom = q_prefs["is_question"] and action in ("chat_message", "ask_custom")
                target_focus = q_prefs["desired_focus"] if user_asked_custom else action
                prompt = f"""
                You are an expert Senior Staff Engineering Mentor, Study Coach, and Technical Career/Interview Assistant for a '{target_role}' candidate.
                Action: {action}
                User Asked Standalone Study/Interview/Job Question?: {user_asked_custom}
                Requested Output Focus: {target_focus} (diagram_requested={q_prefs["wants_diagram"]}, code_requested={q_prefs["wants_code"]})
                Category Focus: {category} | Difficulty: {difficulty}
                Resume Skills: {', '.join((claimed_skills or [])[:8]) or 'General Software Engineering'}
                Resume Summary: {(resume_text or '')[:600]}
                Active Mock Question (ONLY relevant if user is answering/revealing/drilling it): {active_question or 'None yet'}
                Candidate Message / Question: {message or 'Generate a fresh, non-repeated interview question or full solution matching Action.'}
                Recent History & Previously Asked Topics (DO NOT REPEAT ANY OF THESE):
                {hist_block}
                Already Asked Topic IDs / Questions (MUST AVOID REPEATING): {(asked_ids or [])[-20:]}

                CRITICAL RULES:
                1. STANDALONE QUESTIONS ('User Asked Standalone Study/Interview/Job Question? == True', e.g. 'what is java', 'what is java with diagram', 'how to crack backend jobs'):
                   - Answer ONLY what the user asked in Candidate Message (100% focused on that exact subject — do NOT continue an unrelated prior question or grade them!). Set 'evaluation': null.
                   - Match Requested Output Focus strictly:
                     * 'answer': explain clearly in 'solution.right_answer' + 'solution.explanation' ONLY, and set solution.diagram=null, solution.code=null.
                     * 'answer_diagram': explain clearly + generate a topic-specific PlantUML-compatible 'solution.diagram' ONLY, and set solution.code=null.
                     * 'answer_code': explain clearly + generate clean runnable 'solution.code' (10-24 lines) ONLY, and set solution.diagram=null.
                     * 'full': provide Right Answer + Explanation + topic-specific PlantUML Diagram + runnable Code.
                2. ZERO REPETITION: When asking a new mock question (action='next_question' or user asking for a random/new question), invent a completely NEW topic and question not present anywhere in Recent History or Already Asked Topic IDs. Return response_focus='question', evaluation=null, solution=null.
                3. QUESTION-SPECIFIC PLANTUML DIAGRAM: Whenever 'diagram' is included, build 4-6 concise nodes + 4-6 labeled edges that accurately model the EXACT topic in Candidate Message / Active Question (e.g., for Java: '.java Source -> javac Compiler -> Bytecode (.class) -> JVM & JIT -> Native Execution'; for SQL Join: 'Left Table + Right Table -> Join Key -> Filter -> Result Set'). NEVER reuse generic/previous diagrams! Include optional 'plantuml' starting with @startuml and ending with @enduml.
                4. REAL WORKING CODE: Whenever 'code' is included, write 10-24 lines of clean runnable code strictly in the requested/relevant language (java, python, javascript, jsx, sql, etc.).
                5. If user is answering Active Mock Question (not asking a standalone question), grade it with 'evaluation' and set response_focus='full' (or respect action='reveal_answer'/'deep_dive'/'compare_alternatives').

                Respond with ONLY valid raw JSON (no markdown fences) matching these exact keys:
                {{
                  "response_focus": "chat" | "question" | "answer" | "answer_diagram" | "answer_code" | "diagram" | "code" | "full",
                  "coach_reply": "Concise natural response matching what the user asked or answered",
                  "evaluation": null or {{
                    "score": 0-100 integer,
                    "verdict": "short verdict string",
                    "strengths": ["up to 3 strings"],
                    "missing_points": ["up to 3 actionable strings"],
                    "matched_concepts": ["key terms covered"]
                  }},
                  "solution": null (when response_focus is chat or question) or {{
                    "topic": "Exact Topic Title",
                    "right_answer": "Plain Intuition line + Authoritative answer separated by \\n",
                    "explanation": [{{"title": "1. Step", "detail": "Clear mechanism explanation"}}, ... 4 items],
                    "diagram": null (unless requested or full) or {{
                      "title": "Specific Diagram Title for This Exact Topic",
                      "layout": "flow" or "sequence",
                      "caption": "1-line takeaway",
                      "nodes": [{{"id": "A", "label": "Short Node", "sub": "Short Detail", "kind": "start|process|decision|cache|db|success|alert"}}],
                      "edges": [{{"from": "A", "to": "B", "label": "transition or call"}}]
                    }},
                    "code": null (unless requested or full) or {{
                      "title": "Working Code Title",
                      "language": "java|python|javascript|jsx|typescript|sql",
                      "complexity": "Complexity / key guarantee",
                      "snippet": "10-24 lines of real runnable code with \\n newlines",
                      "walkthrough": "1-2 sentence explanation"
                    }},
                    "follow_up": "1 relevant next question on this exact topic"
                  }},
                  "active_question": null or {{
                    "id": "unique_slug",
                    "topic": "Topic Name",
                    "category": "Technical|System Design|Coding|Behavioral|Career",
                    "difficulty": "Easy|Intermediate|Advanced",
                    "question": "Clear interview question on this topic",
                    "plain_hint": "Helpful 1-line hint",
                    "starter_tags": ["Tag1", "Tag2", "Tag3"]
                  }},
                  "quick_prompts": ["3 short clickable follow-up suggestions tailored to this exact topic"]
                }}
                """
                try:
                    res = model.generate_content(prompt)
                    raw_text = (res.text or '').strip()
                    json_match = re.search(r'\{[\s\S]*\}', raw_text)
                    parsed = json.loads(json_match.group(0) if json_match else raw_text)
                    return normalize_gemini_chat_payload(parsed, dynamic_res)
                except Exception as e:
                    logger.warning(f"Gemini mock interview chat failed: {e}. Using dynamic engine.")

        return dynamic_res
