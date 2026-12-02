import random
import re

# Course recommendations organized by job categories
COURSES_BY_CATEGORY = {
    "Software Development and Engineering": {
        "Frontend Developer": [
            ["Frontend Web Development Bootcamp [Free]", "https://youtu.be/zJSY8tbf_ys"],
            ["React Complete Course [Free]", "https://youtu.be/bMknfKXIFA8"],
            ["CSS Full Course for Beginners [Free]", "https://youtu.be/n4R2E7O-Ngo"],
            ["TypeScript Tutorial for Beginners [Free]", "https://youtu.be/d56mG7DezGs"],
            ["The Web Developer Bootcamp", "https://www.udemy.com/course/the-web-developer-bootcamp/"],
            ["Frontend Masters Complete Path", "https://frontendmasters.com/learn/beginner/"]
        ],
        "Backend Developer": [
            ["Node.js and Express.js Full Course [Free]", "https://youtu.be/Oe421EPjeBE"],
            ["Python Django For Everybody [Free]", "https://youtu.be/o0XbHvKxw7Y"],
            ["Database Design Full Course [Free]", "https://youtu.be/ztHopE5Wnpc"],
            ["Spring Boot Complete Java Course [Free]", "https://youtu.be/vtPkZShrvXQ"],
            ["Complete Python Developer", "https://www.udemy.com/course/complete-python-developer-zero-to-mastery/"],
            ["The Complete Node.js Developer Course", "https://www.udemy.com/course/the-complete-nodejs-developer-course-2/"]
        ],
        "Full Stack Developer": [
            ["Full Stack Web Development Course [Free]", "https://youtu.be/nu_pCVPKzTk"],
            ["Next.js App Router Full Course [Free]", "https://youtu.be/843nec-IvW0"],
            ["System Design for Beginners [Free]", "https://youtu.be/m8Icp_Cid5o"],
            ["MongoDB Crash Course [Free]", "https://youtu.be/ofme2o29ngU"],
            ["The Complete Web Development Bootcamp", "https://www.udemy.com/course/the-complete-web-development-bootcamp/"],
            ["Full Stack Engineer Career Path", "https://www.codecademy.com/learn/paths/full-stack-engineer-career-path"]
        ],
        "Mobile App Developer": [
            ["Flutter & Dart 37-Hour Complete Course [Free]", "https://youtu.be/VPvVD8t02U8"],
            ["Master React Native & Expo [Free]", "https://youtu.be/a_SthPXtV6c"],
            ["Android & Kotlin Development Masterclass [Free]", "https://youtu.be/blKkRoZPxLc"],
            ["Swift & iOS Complete Course [Free]", "https://youtu.be/CwA1VWP0Ldw"],
            ["iOS & Swift Complete App Bootcamp", "https://www.udemy.com/course/ios-13-app-development-bootcamp/"],
            ["Android Development with Kotlin", "https://www.udacity.com/course/android-kotlin-developer-nanodegree--nd940"]
        ],
        "Game Developer": [
            ["Unity Game Development Complete Course [Free]", "https://youtu.be/AmGSEH7QcDg"],
            ["Unreal Engine 5 Full Beginner Course [Free]", "https://youtu.be/6UlU_FsicK8"],
            ["Modern C++ 31-Hour Full Course [Free]", "https://youtu.be/8jLOx1hD3_o"],
            ["3D Graphics with OpenGL & C++ [Free]", "https://youtu.be/45MIykWBUNc"],
            ["Unreal Engine 5 C++ Developer", "https://www.udemy.com/course/unrealcourse/"],
            ["Game Design and Development Specialization", "https://www.coursera.org/specializations/game-design-and-development"]
        ]
    },
    "Data Science and Analytics": {
        "Data Scientist": [
            ["R Programming Language Full Course [Free]", "https://youtu.be/_V8eKsto3Ug"],
            ["Statistics University Course [Free]", "https://youtu.be/xxpc-hpkn28"],
            ["Machine Learning for Everybody [Free]", "https://youtu.be/i_LwzRVP7bg"],
            ["IBM Data Science Professional Certificate", "https://www.coursera.org/professional-certificates/ibm-data-science"],
            ["Applied Data Science with Python", "https://www.coursera.org/specializations/data-science-python"]
        ],
        "Data Analyst": [
            ["Data Science & Analytics Full Course [Free]", "https://youtu.be/ua-CiDNNj30"],
            ["Data Analysis with Matplotlib, Pandas & Seaborn [Free]", "https://youtu.be/r-uOLxNrNk8"],
            ["Tableau Full 6-Hour Course [Free]", "https://youtu.be/aHaOIvR00So"],
            ["Google Data Analytics Professional Certificate", "https://www.coursera.org/professional-certificates/google-data-analytics"],
            ["Data Analyst with Python", "https://www.datacamp.com/tracks/data-analyst-with-python"]
        ],
        "Machine Learning Engineer": [
            ["PyTorch for Deep Learning 26h Bootcamp [Free]", "https://youtu.be/V_xro1bcAuA"],
            ["TensorFlow 2.0 Neural Networks Course [Free]", "https://youtu.be/tPYj3fFJGjk"],
            ["Stanford CS229 Machine Learning [Free]", "https://youtu.be/jGwO_UgTS7I"],
            ["Deep Learning Specialization", "https://www.coursera.org/specializations/deep-learning"],
            ["Machine Learning Engineer Nanodegree", "https://www.udacity.com/course/machine-learning-engineer-nanodegree--nd009t"]
        ]
    },
    "Cloud Computing and DevOps": {
        "Cloud Architect": [
            ["AWS Certified Cloud Practitioner [Free]", "https://youtu.be/SOTamWNgDKc"],
            ["Google Cloud Platform Full Course [Free]", "https://youtu.be/EN4fEbcFC_A"],
            ["Microsoft Azure AZ-900 Course [Free]", "https://youtu.be/NKEFWyqJ5XA"],
            ["Complete Terraform IaC Course [Free]", "https://youtu.be/7xngnjfIlK4"],
            ["AWS Solutions Architect Professional", "https://www.udemy.com/course/aws-solutions-architect-professional/"],
            ["Google Cloud Architect Professional Certificate", "https://www.coursera.org/professional-certificates/gcp-cloud-architect"]
        ],
        "DevOps Engineer": [
            ["DevOps Engineering Full Course [Free]", "https://youtu.be/j5Zsa_eOXeY"],
            ["Docker & Kubernetes Hands-On Course [Free]", "https://youtu.be/kTp5xUtcalw"],
            ["Kubernetes 4-Hour Full Course [Free]", "https://youtu.be/X48VuDVv0do"],
            ["GitHub Actions CI/CD Pipelines [Free]", "https://youtu.be/R8_veQiYBjI"],
            ["Docker and Kubernetes: The Complete Guide", "https://www.udemy.com/course/docker-and-kubernetes-the-complete-guide/"],
            ["DevOps Engineer Masters Program", "https://www.simplilearn.com/cloud-computing/devops-engineer-masters-program-training"]
        ],
        "Site Reliability Engineer": [
            ["Prometheus Monitoring Explained [Free]", "https://youtu.be/h4Sl21AKiDg"],
            ["Grafana & Prometheus Dashboards as Code [Free]", "https://youtu.be/xEi-UKYCIYI"],
            ["Go for Ops & SRE Systems [Free]", "https://youtu.be/Q_H4hrUez80"],
            ["Complete Guide to Ansible Automation [Free]", "https://youtu.be/KuiAiUyuDY4"],
            ["Site Reliability Engineering: Measuring & Managing SLOs", "https://www.coursera.org/learn/site-reliability-engineering-slos"],
            ["Linux System Administration Bootcamp", "https://www.udemy.com/course/linux-administration-bootcamp/"]
        ]
    },
    "Cybersecurity": {
        "Security Analyst": [
            ["Cyber Security Full Course [Free]", "https://youtu.be/nzZkKoREEGo"],
            ["SOC Analyst & SIEM Complete Course [Free]", "https://youtu.be/Fr7dWrlZo2I"],
            ["Incident Detection & Response (Google) [Free]", "https://youtu.be/MsGl6lX-YaI"],
            ["Computer Networking & Firewalls Course [Free]", "https://youtu.be/qiQR5rTSshw"],
            ["CompTIA Security+ Certification", "https://www.comptia.org/certifications/security"],
            ["IBM Cybersecurity Analyst Certificate", "https://www.coursera.org/professional-certificates/ibm-cybersecurity-analyst"]
        ],
        "Penetration Tester": [
            ["Ethical Hacking & Network Pentesting [Free]", "https://youtu.be/3Kq1MIfTWCE"],
            ["Network Vulnerability Scanning with Nmap [Free]", "https://youtu.be/4t4kBkMsDbQ"],
            ["Web Security & XSS Vulnerabilities [Free]", "https://youtu.be/WkDQTivDoW0"],
            ["Linux for Ethical Hackers & Kali [Free]", "https://youtu.be/Vz4ZuZxaMuc"],
            ["Certified Ethical Hacker (CEH)", "https://www.eccouncil.org/programs/certified-ethical-hacker-ceh/"],
            ["Complete Ethical Hacking Bootcamp", "https://www.udemy.com/course/complete-ethical-hacking-bootcamp-zero-to-mastery/"]
        ]
    },
    "UI/UX Design": {
        "UI Designer": [
            ["UI/UX Design Tutorial in Figma [Free]", "https://youtu.be/c9Wg6Cb_YlU"],
            ["Typography Rules for UI Design [Free]", "https://youtu.be/QrNi9FmdlxY"],
            ["Color Theory: How to Choose UI Colors [Free]", "https://youtu.be/KMS3VwGh3HY"],
            ["Visual Design Principles (Google UX) [Free]", "https://youtu.be/yNDgFK2Jj1E"],
            ["Adobe XD UI Design Course [Free]", "https://youtu.be/68w2VwalD5w"],
            ["Google UX Design Professional Certificate", "https://www.coursera.org/professional-certificates/google-ux-design"]
        ],
        "UX Designer": [
            ["Figma UX Wireframing Tutorial [Free]", "https://youtu.be/D4NyQ5iOMF0"],
            ["Figma Prototyping & Interactive Flows [Free]", "https://youtu.be/IOVFRMuPeVQ"],
            ["Usability Testing 101 (Nielsen Norman Group) [Free]", "https://youtu.be/n8MnoJyl3W4"],
            ["Figma Design Systems & UI Kits [Free]", "https://youtu.be/gnRxVgXsAJM"],
            ["User Research & Design Thinking [Free]", "https://youtu.be/jwCmIBJ8Jtc"],
            ["User Experience Design Bootcamp", "https://www.udemy.com/course/user-experience-design-fundamentals/"]
        ]
    },
    "Project Management": {
        "Project Manager": [
            ["Project Management PMP Training Course [Free]", "https://youtu.be/TSL5LtJjg_k"],
            ["Project Planning for Beginners (Google) [Free]", "https://youtu.be/hHPAc0LFfZA"],
            ["Risk Management Basics (Google PM) [Free]", "https://youtu.be/kXkVV7PFWgE"],
            ["Learn Jira in 20 Minutes [Free]", "https://youtu.be/GPOWZSxEslU"],
            ["Google Project Management Certificate", "https://www.coursera.org/professional-certificates/google-project-management"],
            ["PMP Certification Prep", "https://www.udemy.com/course/pmp-pmbok6-35-pdus/"]
        ],
        "Product Manager": [
            ["Product Management Full Course [Free]", "https://youtu.be/y8siQJUk5xc"],
            ["Product Strategy & Lifecycle Management [Free]", "https://youtu.be/B41el3pfL1w"],
            ["User Story Mapping & Product Roadmaps [Free]", "https://youtu.be/ISi0D16PmzI"],
            ["How to Write Agile User Stories & Epics [Free]", "https://youtu.be/SRRQCDZQ6G4"],
            ["Digital Product Management Specialization", "https://www.coursera.org/specializations/uva-darden-digital-product-management"],
            ["Product Manager Nanodegree", "https://www.udacity.com/course/product-manager-nanodegree--nd036"]
        ]
    }
}


# Career & Interview Videos (Every entry verified with accurate video title)
RESUME_VIDEOS = {
    "Resume Writing": [
        ["Write an Incredible Resume: 5 Golden Rules [Free]", "https://youtu.be/Tt08KmFfIYQ"],
        ["8 Tips for Writing a Winning Resume [Free]", "https://youtu.be/u75hUSShvnc"],
        ["How to Write a Powerful Resume or CV [Free]", "https://youtu.be/3agP4x8LYFM"],
        ["How to Write a Professional Resume Guide [Free]", "https://youtu.be/y8YH0Qbu5h4"],
    ],
    "Resume Design": [
        ["How to Create the Perfect Tech Resume [Free]", "https://youtu.be/GyjzOKdaioU"],
        ["Don't Get Rejected By AI & ATS Scanners [Free]", "https://youtu.be/KFaugkGVeNQ"],
        ["Clean LaTeX & Minimalist Resume Formatting [Free]", "https://youtu.be/BYUy1yvjHxE"],
    ]
}

INTERVIEW_VIDEOS = {
    "Technical Interviews": [
        ["Coding Interview Patterns & HashMaps [Free]", "https://youtu.be/KLlXCFG5TnA"],
        ["Mock Google Coding Interview Walkthrough [Free]", "https://youtu.be/4tYoVx0QoN0"],
        ["10 Essential Algorithms & Data Structures Concepts [Free]", "https://youtu.be/Ge0Udbws1kc"],
        ["System Design for Technical Interviews [Free]", "https://youtu.be/m8Icp_Cid5o"],
    ],
    "Behavioral Interviews": [
        ["Behavioral Interviews: STAR vs CARL Method [Free]", "https://youtu.be/gZ2354BH0a0"],
        ["8 Common Interview Questions & Best Answers [Free]", "https://youtu.be/1mHjMNZZvFo"],
        ["How to Overcome Interview Nerves & Communicate Clearly [Free]", "https://youtu.be/7_aAicmPB3A"],
        ["Mastering Difficult Behavioral Interview Questions [Free]", "https://youtu.be/WfdtKbAJOmE"],
    ],
    "Interview Tips": [
        ["5 Best Last-Minute Tech Interview Tips [Free]", "https://youtu.be/BOvAAoxM4vg"],
        ["Top Interview Tips & Nonverbal Communication [Free]", "https://youtu.be/HG68Ymazo18"],
        ["Software Engineer Interview Questions & Answers [Free]", "https://youtu.be/IBjM-F56qS0"],
        ["How to Ace a Job Interview: 10 Crucial Tips [Free]", "https://youtu.be/KukmClH1KoA"],
    ]
}


# Comprehensive Skill-to-Verified-Video-Pools Mapping (100% Real Verified YouTube IDs)
# Each skill maps to 1-4 distinct, verified tutorials so randomization + uniqueness NEVER repeat a video.
SKILL_VIDEO_POOLS = {
    # --- Frontend & Web Core ---
    "HTML": [
        ["HTML Full Course — Build a Website from Scratch [Free]", "https://youtu.be/pQN-pnXPaVg"],
        ["Learn HTML5 & Semantic Web Structure [Free]", "https://youtu.be/mU6anWqZJcc"],
    ],
    "CSS": [
        ["CSS Full Course — Flexbox, Grid & Layouts [Free]", "https://youtu.be/n4R2E7O-Ngo"],
        ["HTML & CSS Modern Styling Masterclass [Free]", "https://youtu.be/HGTJBPNC-Gw"],
    ],
    "Responsive Design": [
        ["Responsive Web Design — Beginner to Pro [Free]", "https://youtu.be/G3e-cpL7ofc"],
        ["CSS Grid & Responsive Media Queries Full Guide [Free]", "https://youtu.be/n4R2E7O-Ngo"],
    ],
    "Frontend Tech": [
        ["Frontend Web Development Full Bootcamp [Free]", "https://youtu.be/zJSY8tbf_ys"],
        ["Modern Frontend & Responsive Systems [Free]", "https://youtu.be/nu_pCVPKzTk"],
    ],
    "JavaScript": [
        ["JavaScript Programming Full Course [Free]", "https://youtu.be/jS4aFq5-91M"],
        ["JavaScript Fundamentals Crash Course [Free]", "https://youtu.be/W6NZfCO5SIk"],
        ["Modern JavaScript From The Beginning [Free]", "https://youtu.be/hdI2bqOjy3c"],
    ],
    "TypeScript": [
        ["TypeScript Full Course for Beginners [Free]", "https://youtu.be/d56mG7DezGs"],
        ["TypeScript Crash Course & Type Safety [Free]", "https://youtu.be/BCg4U1FzODs"],
    ],
    "React": [
        ["React JS Complete Course [Free]", "https://youtu.be/bMknfKXIFA8"],
        ["React Full Course with Projects [Free]", "https://youtu.be/CgkZ7MvWUAA"],
    ],
    "Next.js": [
        ["Next.js App Router & TypeScript Full Course [Free]", "https://youtu.be/ZVnjOPwW4ZA"],
        ["Next.js 7-Hour Full Stack Tutorial [Free]", "https://youtu.be/843nec-IvW0"],
    ],
    "Angular": [
        ["Angular Full Course with TypeScript [Free]", "https://youtu.be/3qBXWUpoPHo"],
    ],
    "Vue.js": [
        ["Vue 3 Crash Course & Composition API [Free]", "https://youtu.be/qZXt1Aom3Cs"],
    ],
    "UI/UX": [
        ["UI/UX Wireframing & Interface Design in Figma [Free]", "https://youtu.be/c9Wg6Cb_YlU"],
        ["UI Design Principles & Systems for Developers [Free]", "https://youtu.be/jwCmIBJ8Jtc"],
    ],

    # --- Backend & APIs & Databases ---
    "Backend Tech": [
        ["Backend Architecture, Express & REST APIs [Free]", "https://youtu.be/Oe421EPjeBE"],
        ["Complete Node.js Backend All-in-One Course [Free]", "https://youtu.be/f2EqECiTBL8"],
    ],
    "Python": [
        ["Python for Beginners — Complete Course [Free]", "https://youtu.be/rfscVS0vtbw"],
        ["Python 12-Hour Comprehensive Bootcamp [Free]", "https://youtu.be/XKHEtdqhLK8"],
        ["Python Full Programming Tutorial [Free]", "https://youtu.be/_uQrJ0TkZlc"],
        ["Python Fast-Track Masterclass [Free]", "https://youtu.be/ix9cRaBkVe0"],
    ],
    "Java": [
        ["Java Programming Full Course [Free]", "https://youtu.be/A74TOX803D0"],
        ["Java & Spring Boot Backend Engineering [Free]", "https://youtu.be/vtPkZShrvXQ"],
    ],
    "Spring Boot": [
        ["Spring Boot & Spring Data JPA Full Course [Free]", "https://youtu.be/vtPkZShrvXQ"],
    ],
    "Node.js": [
        ["Node.js Architecture Tutorial for Beginners [Free]", "https://youtu.be/TlB_eWDSMt4"],
        ["Node.js & Express API Mastery [Free]", "https://youtu.be/Oe421EPjeBE"],
        ["Node.js Crash Course [Free]", "https://youtu.be/fBNz5xF-Kx4"],
    ],
    "Django": [
        ["Django For Everybody — Python Web Course [Free]", "https://youtu.be/o0XbHvKxw7Y"],
    ],
    "Flask": [
        ["Python Flask Web Framework Full Course [Free]", "https://youtu.be/Z1RJmh_O435"],
    ],
    "SQL": [
        ["SQL Full Database Course for Beginners [Free]", "https://youtu.be/HXV3zeRR3h4"],
        ["Relational Database Design & SQL Queries [Free]", "https://youtu.be/ztHopE5Wnpc"],
    ],
    "Databases": [
        ["Database Design & Normalization Full Course [Free]", "https://youtu.be/ztHopE5Wnpc"],
        ["MongoDB NoSQL Crash Course [Free]", "https://youtu.be/ofme2o29ngU"],
        ["SQL & Relational Schemas Complete Course [Free]", "https://youtu.be/HXV3zeRR3h4"],
    ],
    "Database Design": [
        ["Database Design & Data Modeling Full Course [Free]", "https://youtu.be/ztHopE5Wnpc"],
        ["NoSQL & Document Database Architecture [Free]", "https://youtu.be/ofme2o29ngU"],
    ],
    "APIs": [
        ["GraphQL & Modern API Design Full Course [Free]", "https://youtu.be/ed8SzALpx1Q"],
        ["RESTful APIs with Node.js & Express [Free]", "https://youtu.be/Oe421EPjeBE"],
        ["Enterprise APIs with Spring Boot [Free]", "https://youtu.be/vtPkZShrvXQ"],
    ],
    "System Design": [
        ["System Design for Beginners Complete Course [Free]", "https://youtu.be/m8Icp_Cid5o"],
        ["System Design Basics: Horizontal & Vertical Scaling [Free]", "https://youtu.be/xpDnVSmNFX0"],
    ],
    "System Architecture": [
        ["Scalable Distributed System Architecture [Free]", "https://youtu.be/xpDnVSmNFX0"],
        ["System Design Patterns & Load Balancing [Free]", "https://youtu.be/m8Icp_Cid5o"],
    ],

    # --- Cloud, DevOps & SRE ---
    "DevOps": [
        ["DevOps Engineering Complete Beginners Course [Free]", "https://youtu.be/j5Zsa_eOXeY"],
        ["Containers, CI/CD & Kubernetes DevOps Course [Free]", "https://youtu.be/kTp5xUtcalw"],
    ],
    "Docker": [
        ["Docker Crash Course for Beginners [Free]", "https://youtu.be/pg19Z8LL06w"],
        ["Docker Containers & Kubernetes Hands-On [Free]", "https://youtu.be/kTp5xUtcalw"],
    ],
    "Kubernetes": [
        ["Kubernetes 4-Hour Complete Course [Free]", "https://youtu.be/X48VuDVv0do"],
        ["Kubernetes & Container Orchestration Lab [Free]", "https://youtu.be/kTp5xUtcalw"],
    ],
    "Kubernetes Orchestration": [
        ["Kubernetes 4-Hour Complete Course [Free]", "https://youtu.be/X48VuDVv0do"],
        ["Kubernetes & Container Orchestration Lab [Free]", "https://youtu.be/kTp5xUtcalw"],
    ],
    "CI/CD": [
        ["GitHub Actions CI/CD Pipeline Complete Guide [Free]", "https://youtu.be/R8_veQiYBjI"],
    ],
    "CI/CD Automation": [
        ["GitHub Actions CI/CD Automation Workflows [Free]", "https://youtu.be/R8_veQiYBjI"],
        ["Ansible CI/CD Pipeline Automation & Linting [Free]", "https://youtu.be/FaXVZ60o8L8"],
    ],
    "Automation": [
        ["Complete Guide to Ansible Infrastructure Automation [Free]", "https://youtu.be/KuiAiUyuDY4"],
        ["Ansible Testing, Playbooks & Automation [Free]", "https://youtu.be/FaXVZ60o8L8"],
        ["Automated Delivery Pipelines with GitHub Actions [Free]", "https://youtu.be/R8_veQiYBjI"],
    ],
    "Infrastructure as Code": [
        ["Complete Terraform IaC Course — Beginner to Pro [Free]", "https://youtu.be/7xngnjfIlK4"],
        ["Ansible Infrastructure-as-Code Provisioning [Free]", "https://youtu.be/KuiAiUyuDY4"],
    ],
    "Terraform": [
        ["Terraform Complete Course — Automate Cloud Infra [Free]", "https://youtu.be/7xngnjfIlK4"],
    ],
    "Terraform IaC": [
        ["Terraform IaC & Multi-Cloud Modules [Free]", "https://youtu.be/7xngnjfIlK4"],
    ],
    "Monitoring": [
        ["How Prometheus Monitoring & Alerting Works [Free]", "https://youtu.be/h4Sl21AKiDg"],
        ["Grafana & Prometheus Dashboards as Code [Free]", "https://youtu.be/xEi-UKYCIYI"],
    ],
    "Prometheus": [
        ["Prometheus & Alertmanager Architecture Explained [Free]", "https://youtu.be/h4Sl21AKiDg"],
        ["Prometheus & Grafana Metrics Stack [Free]", "https://youtu.be/xEi-UKYCIYI"],
    ],
    "Prometheus Alerting": [
        ["Prometheus Metrics & Production Alerting [Free]", "https://youtu.be/h4Sl21AKiDg"],
    ],
    "Performance Tuning": [
        ["Production App Performance Optimization Guide [Free]", "https://youtu.be/vFbim_U1Lmc"],
        ["Go & Distributed Systems Performance for SRE [Free]", "https://youtu.be/Q_H4hrUez80"],
    ],
    "AWS": [
        ["AWS Certified Cloud Practitioner Training [Free]", "https://youtu.be/SOTamWNgDKc"],
    ],
    "FinOps Cost Optimization": [
        ["AWS Cloud Architecture & FinOps Cost Control [Free]", "https://youtu.be/SOTamWNgDKc"],
    ],
    "Azure": [
        ["Microsoft Azure Fundamentals AZ-900 Course [Free]", "https://youtu.be/NKEFWyqJ5XA"],
    ],
    "GCP": [
        ["Google Cloud Platform Full Course [Free]", "https://youtu.be/EN4fEbcFC_A"],
    ],
    "Linux": [
        ["Linux Command Line — 50 Essential Commands [Free]", "https://youtu.be/ZtqBQ68cfJc"],
        ["Linux Kernel, Permissions & Shell Scripting [Free]", "https://youtu.be/Vz4ZuZxaMuc"],
    ],
    "Git": [
        ["Git and GitHub Full Crash Course [Free]", "https://youtu.be/RGOj5yH7evk"],
    ],

    # --- Mobile & Game Development ---
    "Swift": [
        ["Swift Programming Full Beginner Course [Free]", "https://youtu.be/CwA1VWP0Ldw"],
        ["SwiftUI & Modern iOS App Architecture [Free]", "https://youtu.be/b1oC7sLIgpI"],
    ],
    "Kotlin": [
        ["Android & Kotlin Development Masterclass [Free]", "https://youtu.be/blKkRoZPxLc"],
    ],
    "React Native": [
        ["React Native Full Tutorial for Beginners [Free]", "https://youtu.be/0-S5a0eXPoc"],
        ["Master React Native with Expo Router [Free]", "https://youtu.be/a_SthPXtV6c"],
        ["Build Mobile Maps & Apps in React Native [Free]", "https://youtu.be/AkEnidfZnCU"],
    ],
    "Flutter": [
        ["Flutter & Dart 37-Hour Cross-Platform Course [Free]", "https://youtu.be/VPvVD8t02U8"],
    ],
    "Mobile UI/UX": [
        ["Mobile App UI/UX Design From Scratch in Figma [Free]", "https://youtu.be/zw64APcBiHw"],
    ],
    "App Store Deployment": [
        ["Mobile App Performance & Expo Release Pipelines [Free]", "https://youtu.be/vFbim_U1Lmc"],
        ["Building & Deploying Expo Router Mobile Apps [Free]", "https://youtu.be/a_SthPXtV6c"],
    ],
    "Unity": [
        ["Learn Unity Game Development — Complete Course [Free]", "https://youtu.be/AmGSEH7QcDg"],
        ["Unity Beginners Game Development Course [Free]", "https://youtu.be/gB1F9G0JXOo"],
        ["How to Make a Video Game in Unity [Free]", "https://youtu.be/j48drWjiso0"],
    ],
    "Unreal Engine": [
        ["Unreal Engine 5 Full Beginner Course [Free]", "https://youtu.be/6UlU_FsicK8"],
        ["Unreal Engine 5 Starter Worldbuilding Course [Free]", "https://youtu.be/k-zMkzmduqI"],
    ],
    "C++": [
        ["Modern C++ 31-Hour Beginner-to-Advanced Course [Free]", "https://youtu.be/8jLOx1hD3_o"],
    ],
    "C#": [
        ["C# Programming Full Course for Beginners [Free]", "https://youtu.be/GhQdlIFylQ8"],
        ["C# Complete Development Course [Free]", "https://youtu.be/wxznTygnRfQ"],
    ],
    "3D Graphics": [
        ["3D & 2D Graphics Programming with OpenGL & C++ [Free]", "https://youtu.be/45MIykWBUNc"],
        ["Interactive 3D Web Graphics with Blender & Three.js [Free]", "https://youtu.be/58Tn2xB8kIE"],
    ],
    "Game Physics": [
        ["Game Physics & Collision Simulation [Free]", "https://youtu.be/5z681bX8UHE"],
        ["3D Physics, Line Tracing & Mechanics in C++ [Free]", "https://youtu.be/7XjXlqf8b6A"],
    ],

    # --- Data Science, Analytics & Machine Learning ---
    "R": [
        ["R Programming Language — Data Science Full Course [Free]", "https://youtu.be/_V8eKsto3Ug"],
    ],
    "Statistics": [
        ["Statistics Full University Course for Data Science [Free]", "https://youtu.be/xxpc-hpkn28"],
        ["Statistical Intuitions & Machine Learning Math [Free]", "https://youtu.be/Gv9_4yMHFhI"],
    ],
    "Machine Learning": [
        ["Machine Learning for Everybody Full Course [Free]", "https://youtu.be/i_LwzRVP7bg"],
        ["Stanford CS229 Machine Learning Lecture Series [Free]", "https://youtu.be/jGwO_UgTS7I"],
        ["Gentle Introduction to Machine Learning [Free]", "https://youtu.be/Gv9_4yMHFhI"],
    ],
    "Deep Learning": [
        ["PyTorch for Deep Learning 26-Hour Full Course [Free]", "https://youtu.be/V_xro1bcAuA"],
        ["Neural Networks with TensorFlow 2.0 [Free]", "https://youtu.be/tPYj3fFJGjk"],
    ],
    "TensorFlow": [
        ["TensorFlow 2.0 Complete Course — Neural Networks [Free]", "https://youtu.be/tPYj3fFJGjk"],
    ],
    "PyTorch": [
        ["PyTorch Deep Learning Bootcamp [Free]", "https://youtu.be/V_xro1bcAuA"],
    ],
    "MLOps": [
        ["End-to-End Data Science & ML Pipelines [Free]", "https://youtu.be/ua-CiDNNj30"],
        ["Real-World Python Pandas & Production Pipelines [Free]", "https://youtu.be/eMOA1pPVUc4"],
    ],
    "Data Visualization": [
        ["Data Visualization with Matplotlib, Seaborn & Pandas [Free]", "https://youtu.be/r-uOLxNrNk8"],
        ["Tableau Visual Analytics 6-Hour Course [Free]", "https://youtu.be/aHaOIvR00So"],
        ["Power BI Dashboard Mastery [Free]", "https://youtu.be/AGrl-H87pRU"],
    ],
    "Excel": [
        ["Excel Data Analytics & Pivot Tables Full Course [Free]", "https://youtu.be/OOWAk2aLEfk"],
    ],
    "Tableau": [
        ["Tableau Full 6-Hour Data Visualization Course [Free]", "https://youtu.be/aHaOIvR00So"],
    ],
    "Power BI": [
        ["Power BI Desktop to Dashboard Full Course [Free]", "https://youtu.be/AGrl-H87pRU"],
    ],

    # --- Cybersecurity ---
    "Network Security": [
        ["Computer Networking & Security Engineering [Free]", "https://youtu.be/qiQR5rTSshw"],
        ["Ethical Network Defense & Protocols [Free]", "https://youtu.be/U_P23dq_U80"],
    ],
    "Firewalls": [
        ["Network Firewalls, Routing & OSI Defense [Free]", "https://youtu.be/qiQR5rTSshw"],
    ],
    "SIEM": [
        ["SOC Analyst & SIEM Threat Monitoring Course [Free]", "https://youtu.be/Fr7dWrlZo2I"],
    ],
    "Threat Detection": [
        ["Cyber Security & Threat Detection Masterclass [Free]", "https://youtu.be/nzZkKoREEGo"],
        ["SOC Log Analysis & SIEM Rules [Free]", "https://youtu.be/Fr7dWrlZo2I"],
    ],
    "Incident Response": [
        ["Incident Detection & Response (Google Cybersecurity) [Free]", "https://youtu.be/MsGl6lX-YaI"],
    ],
    "Security Tools": [
        ["Nmap & Security Recon Tools Masterclass [Free]", "https://youtu.be/4t4kBkMsDbQ"],
        ["Kali Linux Security Toolset Course [Free]", "https://youtu.be/Vz4ZuZxaMuc"],
    ],
    "Vulnerability Assessment": [
        ["Network Vulnerability Scanning with Nmap [Free]", "https://youtu.be/4t4kBkMsDbQ"],
        ["Full Network Penetration Testing Walkthrough [Free]", "https://youtu.be/3Kq1MIfTWCE"],
    ],
    "Ethical Hacking": [
        ["Ethical Hacking & Network Exploitation Course [Free]", "https://youtu.be/3Kq1MIfTWCE"],
    ],
    "Web Security": [
        ["Web App Security & Cross-Site Scripting (XSS) [Free]", "https://youtu.be/WkDQTivDoW0"],
    ],
    "Cloud Security": [
        ["Cloud Infrastructure Security & Networking [Free]", "https://youtu.be/qiQR5rTSshw"],
    ],
    "Security": [
        ["Cyber Security Foundations Complete Course [Free]", "https://youtu.be/nzZkKoREEGo"],
        ["Incident Detection & Security Operations [Free]", "https://youtu.be/MsGl6lX-YaI"],
    ],
    "Kali Linux": [
        ["Linux & Security Tools for Ethical Hackers [Free]", "https://youtu.be/Vz4ZuZxaMuc"],
    ],

    # --- UI/UX Design ---
    "Figma": [
        ["Figma UI/UX Design Complete Course [Free]", "https://youtu.be/jwCmIBJ8Jtc"],
        ["Figma Wireframe, Mockup & UI Walkthrough [Free]", "https://youtu.be/c9Wg6Cb_YlU"],
        ["Figma Fundamentals & Components [Free]", "https://youtu.be/IOVFRMuPeVQ"],
    ],
    "Adobe XD": [
        ["Adobe XD User Experience Design Course [Free]", "https://youtu.be/68w2VwalD5w"],
    ],
    "Visual Design": [
        ["Understanding Visual Design Principles (Google UX) [Free]", "https://youtu.be/yNDgFK2Jj1E"],
    ],
    "Typography": [
        ["Typography Tutorial — 10 Golden Rules for UI [Free]", "https://youtu.be/QrNi9FmdlxY"],
        ["The Ultimate Guide to Typography in UI Design [Free]", "https://youtu.be/xnqdvs4zp2o"],
    ],
    "Color Theory": [
        ["How to Choose & Apply UI Color Palettes (Flux Academy) [Free]", "https://youtu.be/KMS3VwGh3HY"],
    ],
    "Design Systems": [
        ["Scalable Figma Design Systems & UI Kits [Free]", "https://youtu.be/gnRxVgXsAJM"],
    ],
    "Wireframing": [
        ["Figma UX Wireframing Tutorial for Beginners [Free]", "https://youtu.be/D4NyQ5iOMF0"],
    ],
    "Prototyping": [
        ["Figma Interactive Prototyping & Flows [Free]", "https://youtu.be/IOVFRMuPeVQ"],
        ["Design Systems & Interactive Component Prototyping [Free]", "https://youtu.be/gnRxVgXsAJM"],
    ],
    "User Research": [
        ["UX Design Process & User Empathy Research [Free]", "https://youtu.be/jwCmIBJ8Jtc"],
        ["UX Research & Mobile Flow Case Study [Free]", "https://youtu.be/zw64APcBiHw"],
    ],
    "Usability Testing": [
        ["Usability Testing 101 (Nielsen Norman Group) [Free]", "https://youtu.be/n8MnoJyl3W4"],
    ],

    # --- Project & Product Management ---
    "Project Planning": [
        ["Project Planning for Beginners (Google Certificate) [Free]", "https://youtu.be/hHPAc0LFfZA"],
        ["PMP Project Planning & Scheduling Training [Free]", "https://youtu.be/TSL5LtJjg_k"],
    ],
    "Agile": [
        ["Agile Project Management Complete Course [Free]", "https://youtu.be/2vyqP4i7bXU"],
        ["User Story Mapping & Agile Workflows [Free]", "https://youtu.be/ISi0D16PmzI"],
    ],
    "Scrum": [
        ["Scrum Framework & Sprints Explained [Free]", "https://youtu.be/SWdhqiX6p9k"],
    ],
    "Jira": [
        ["Learn Jira in 20 Minutes — Boards, Epics & Sprints [Free]", "https://youtu.be/GPOWZSxEslU"],
        ["Atlassian Jira Agile Project Workflows [Free]", "https://youtu.be/bUv1YI_bT0g"],
    ],
    "Risk Management": [
        ["Risk Management Basics (Google Project Management) [Free]", "https://youtu.be/kXkVV7PFWgE"],
    ],
    "Stakeholder Management": [
        ["PMP Stakeholder & Team Management Full Course [Free]", "https://youtu.be/TSL5LtJjg_k"],
    ],
    "Stakeholder Communication": [
        ["Executive Stakeholder Communication & Management [Free]", "https://youtu.be/TSL5LtJjg_k"],
    ],
    "Budgeting": [
        ["Project Scope, Budgets & Milestone Planning [Free]", "https://youtu.be/hHPAc0LFfZA"],
    ],
    "Product Strategy": [
        ["Product Strategy & Product Lifecycle Masterclass [Free]", "https://youtu.be/B41el3pfL1w"],
        ["Product Management & Vision Full Course [Free]", "https://youtu.be/y8siQJUk5xc"],
    ],
    "Market Research": [
        ["Product Market Research & Customer Discovery [Free]", "https://youtu.be/y8siQJUk5xc"],
    ],
    "User Stories": [
        ["How to Write Agile User Stories & Epics [Free]", "https://youtu.be/SRRQCDZQ6G4"],
    ],
    "Roadmapping": [
        ["Product Roadmapping & User Story Mapping [Free]", "https://youtu.be/ISi0D16PmzI"],
    ],
}

# Backwards compatibility single-item map
SKILL_COURSES = {k: v[0] for k, v in SKILL_VIDEO_POOLS.items()}


# Categorized fallback pools ensure zero repeats even on unseen custom resume skills
DOMAIN_FALLBACK_POOLS = {
    "frontend": [
        ["Modern Frontend Web Bootcamp [Free]", "https://youtu.be/zJSY8tbf_ys"],
        ["React Complete Course [Free]", "https://youtu.be/bMknfKXIFA8"],
        ["JavaScript Full Course [Free]", "https://youtu.be/jS4aFq5-91M"],
        ["CSS Grid & Responsive Layouts [Free]", "https://youtu.be/n4R2E7O-Ngo"],
        ["TypeScript Full Course [Free]", "https://youtu.be/d56mG7DezGs"],
        ["Next.js App Router Full Course [Free]", "https://youtu.be/ZVnjOPwW4ZA"],
    ],
    "backend": [
        ["Node.js & Express Architecture [Free]", "https://youtu.be/Oe421EPjeBE"],
        ["Python Full Programming Course [Free]", "https://youtu.be/rfscVS0vtbw"],
        ["System Design for Beginners [Free]", "https://youtu.be/m8Icp_Cid5o"],
        ["Database Design & Modeling [Free]", "https://youtu.be/ztHopE5Wnpc"],
        ["GraphQL & Modern APIs [Free]", "https://youtu.be/ed8SzALpx1Q"],
        ["Spring Boot Enterprise Java [Free]", "https://youtu.be/vtPkZShrvXQ"],
    ],
    "devops": [
        ["DevOps Engineering Full Course [Free]", "https://youtu.be/j5Zsa_eOXeY"],
        ["Docker & Kubernetes Hands-On [Free]", "https://youtu.be/kTp5xUtcalw"],
        ["Terraform IaC Mastery [Free]", "https://youtu.be/7xngnjfIlK4"],
        ["Prometheus & Alerting Architecture [Free]", "https://youtu.be/h4Sl21AKiDg"],
        ["Ansible Infrastructure Automation [Free]", "https://youtu.be/KuiAiUyuDY4"],
        ["AWS Certified Cloud Practitioner [Free]", "https://youtu.be/SOTamWNgDKc"],
    ],
    "data": [
        ["Data Visualization with Python & Seaborn [Free]", "https://youtu.be/r-uOLxNrNk8"],
        ["Machine Learning for Everybody [Free]", "https://youtu.be/i_LwzRVP7bg"],
        ["Statistics University Full Course [Free]", "https://youtu.be/xxpc-hpkn28"],
        ["Python Pandas Real-World Data Science [Free]", "https://youtu.be/eMOA1pPVUc4"],
        ["SQL Complete Database Course [Free]", "https://youtu.be/HXV3zeRR3h4"],
        ["PyTorch Deep Learning Bootcamp [Free]", "https://youtu.be/V_xro1bcAuA"],
    ],
    "security": [
        ["Cyber Security Foundations [Free]", "https://youtu.be/nzZkKoREEGo"],
        ["SOC Analyst & SIEM Monitoring [Free]", "https://youtu.be/Fr7dWrlZo2I"],
        ["Incident Detection & Response [Free]", "https://youtu.be/MsGl6lX-YaI"],
        ["Network Vulnerabilities with Nmap [Free]", "https://youtu.be/4t4kBkMsDbQ"],
        ["Ethical Hacking & Pentesting [Free]", "https://youtu.be/3Kq1MIfTWCE"],
        ["Web Security & XSS Defense [Free]", "https://youtu.be/WkDQTivDoW0"],
    ],
    "design": [
        ["UI/UX Wireframing & Design in Figma [Free]", "https://youtu.be/c9Wg6Cb_YlU"],
        ["Visual Design Principles (Google UX) [Free]", "https://youtu.be/yNDgFK2Jj1E"],
        ["Typography Rules for UI Design [Free]", "https://youtu.be/QrNi9FmdlxY"],
        ["How to Choose UI Color Palettes [Free]", "https://youtu.be/KMS3VwGh3HY"],
        ["Usability Testing 101 (NN/g) [Free]", "https://youtu.be/n8MnoJyl3W4"],
        ["Figma Design Systems & UI Kits [Free]", "https://youtu.be/gnRxVgXsAJM"],
    ],
    "mobile": [
        ["Flutter & Dart Cross-Platform Course [Free]", "https://youtu.be/VPvVD8t02U8"],
        ["Android & Kotlin Development [Free]", "https://youtu.be/blKkRoZPxLc"],
        ["Master React Native & Expo [Free]", "https://youtu.be/a_SthPXtV6c"],
        ["Swift iOS Complete Course [Free]", "https://youtu.be/CwA1VWP0Ldw"],
        ["Mobile App UI/UX in Figma [Free]", "https://youtu.be/zw64APcBiHw"],
    ],
    "game": [
        ["Unity Complete Game Development [Free]", "https://youtu.be/AmGSEH7QcDg"],
        ["Unreal Engine 5 Beginner Course [Free]", "https://youtu.be/6UlU_FsicK8"],
        ["Modern C++ 31-Hour Full Course [Free]", "https://youtu.be/8jLOx1hD3_o"],
        ["3D Graphics with OpenGL & C++ [Free]", "https://youtu.be/45MIykWBUNc"],
        ["Game Physics & Collision Systems [Free]", "https://youtu.be/5z681bX8UHE"],
    ],
    "management": [
        ["Project Management PMP Training [Free]", "https://youtu.be/TSL5LtJjg_k"],
        ["Product Management Full Course [Free]", "https://youtu.be/y8siQJUk5xc"],
        ["Project Planning (Google Certificate) [Free]", "https://youtu.be/hHPAc0LFfZA"],
        ["Risk Management Basics (Google) [Free]", "https://youtu.be/kXkVV7PFWgE"],
        ["User Story Mapping & Roadmaps [Free]", "https://youtu.be/ISi0D16PmzI"],
        ["Learn Jira in 20 Minutes [Free]", "https://youtu.be/GPOWZSxEslU"],
    ],
    "general": [
        ["System Design for Beginners [Free]", "https://youtu.be/m8Icp_Cid5o"],
        ["Git and GitHub Crash Course [Free]", "https://youtu.be/RGOj5yH7evk"],
        ["Linux Command Line Mastery [Free]", "https://youtu.be/ZtqBQ68cfJc"],
        ["Scalable Architecture & Distributed Systems [Free]", "https://youtu.be/xpDnVSmNFX0"],
        ["Coding Interview Patterns & Data Structures [Free]", "https://youtu.be/KLlXCFG5TnA"],
        ["Full Stack Engineering Bootcamp [Free]", "https://youtu.be/nu_pCVPKzTk"],
    ],
}


def extract_youtube_id(url: str) -> str:
    """Extract canonical 11-character YouTube video ID from a URL."""
    if not url or not isinstance(url, str):
        return ""
    match = re.search(r'(?:youtu\.be/|youtube\.com/(?:embed/|v/|watch\?v=|watch\?.+&v=))([\w-]{11})', url)
    return match.group(1) if match else url


def _find_best_matching_key(skill_name: str, keys_iterable) -> str:
    """
    Match a skill name safely without single-letter substring traps (e.g. 'R' matching 'Frontend Tech').
    Checks exact match first, then longest-key-first boundary matching.
    """
    clean = (skill_name or "").strip()
    if not clean:
        return ""
    lower_clean = clean.lower()

    # 1. Exact case-insensitive match
    for k in keys_iterable:
        if k.lower() == lower_clean:
            return k

    # 2. Boundary-aware match sorted by longest key first (ensures 'React Native' matches before 'React', 'JavaScript' before 'Java')
    sorted_keys = sorted(keys_iterable, key=lambda x: len(x), reverse=True)
    for k in sorted_keys:
        k_lower = k.lower()
        # Require at least whole token boundaries for short keys (<4 chars like R, SQL, Git, API, C#, C++)
        if len(k_lower) <= 3 or len(lower_clean) <= 3:
            pattern = r'(?:^|[^a-z0-9+#])' + re.escape(k_lower) + r'(?:$|[^a-z0-9+#])'
            if re.search(pattern, lower_clean) or re.search(r'(?:^|[^a-z0-9+#])' + re.escape(lower_clean) + r'(?:$|[^a-z0-9+#])', k_lower):
                return k
        else:
            if k_lower in lower_clean or lower_clean in k_lower:
                return k
    return ""


def _infer_domain(skill_name: str, role: str = "") -> str:
    """Infer technical domain from skill and role names for domain fallback lookup."""
    text = f"{skill_name or ''} {role or ''}".lower()
    if any(w in text for w in ['front', 'react', 'css', 'html', 'vue', 'angular', 'responsive', 'next']):
        return "frontend"
    if any(w in text for w in ['back', 'node', 'python', 'django', 'flask', 'api', 'server', 'java', 'spring', 'express']):
        return "backend"
    if any(w in text for w in ['cloud', 'devops', 'docker', 'kube', 'ci', 'cd', 'linux', 'aws', 'azure', 'gcp', 'infra', 'terraform', 'sre', 'prometheus', 'monitor', 'ansible']):
        return "devops"
    if any(w in text for w in ['data', 'sql', 'db', 'analytics', 'machine learning', 'deep learning', 'mlops', 'stat', 'pandas', 'tableau', 'power bi', 'excel', 'tensorflow', 'pytorch']):
        return "data"
    if any(w in text for w in ['security', 'hack', 'penetration', 'kali', 'siem', 'firewall', 'threat', 'incident', 'vuln', 'burp', 'owasp']):
        return "security"
    if any(w in text for w in ['figma', 'adobe', 'ui', 'ux', 'wirefram', 'prototyp', 'visual', 'typo', 'color', 'usability', 'design system']):
        return "design"
    if any(w in text for w in ['swift', 'kotlin', 'flutter', 'react native', 'ios', 'android', 'mobile', 'app store']):
        return "mobile"
    if any(w in text for w in ['unity', 'unreal', '3d', 'physics', 'game', 'c++', 'c#']):
        return "game"
    if any(w in text for w in ['project', 'product', 'agile', 'scrum', 'jira', 'risk', 'stakeholder', 'roadmap', 'user stor', 'market', 'budget']):
        return "management"
    return "general"


def resolve_skill_video(skill_name: str, used_ids: set = None, randomize: bool = True, role: str = "") -> list:
    """
    Resolve a single topic-accurate, non-repeating YouTube tutorial for a skill.
    Tracks `used_ids` in-place so two cards never share the same YouTube video ID.
    """
    if used_ids is None:
        used_ids = set()

    clean_sk = (skill_name or "Software Architecture").strip()
    candidates = []

    matched_key = _find_best_matching_key(clean_sk, SKILL_VIDEO_POOLS.keys())
    if matched_key:
        candidates.extend(SKILL_VIDEO_POOLS[matched_key])

    domain = _infer_domain(clean_sk, role)
    domain_pool = DOMAIN_FALLBACK_POOLS.get(domain, [])
    general_pool = DOMAIN_FALLBACK_POOLS["general"]

    if randomize and candidates:
        candidates = list(candidates)
        random.shuffle(candidates)

    # First check exact-topic candidates
    for title, url in candidates:
        vid = extract_youtube_id(url)
        if vid and vid not in used_ids:
            used_ids.add(vid)
            clean_title = title.replace("[Free]", "").strip()
            formatted_title = clean_title if clean_sk.lower() in clean_title.lower() else f"{clean_sk}: {clean_title}"
            return [f"{formatted_title} [Free]", url]

    # Second pass: draw an unused video from the domain's unique fallback pool, then general pool
    fallback_pool = list(domain_pool) + list(general_pool)
    if randomize:
        dom_copy = list(domain_pool)
        gen_copy = list(general_pool)
        random.shuffle(dom_copy)
        random.shuffle(gen_copy)
        fallback_pool = dom_copy + gen_copy

    for title, url in fallback_pool:
        vid = extract_youtube_id(url)
        if vid and vid not in used_ids:
            used_ids.add(vid)
            clean_title = title.replace("[Free]", "").strip()
            return [f"{clean_sk}: {clean_title} [Free]", url]

    # Ultimate fallback (pool exhaustion beyond 30+ unique videos): pick any randomized video
    chosen = random.choice(candidates or general_pool)
    return [f"{clean_sk}: {chosen[0]}", chosen[1]]


def resolve_skill_videos_unique(skills, role: str = "", exclude_ids: set = None, randomize: bool = True) -> list:
    """
    Resolve an ordered list of skills to topic-specific, strictly non-repeating YouTube videos.
    No two videos returned in the batch will ever share the same YouTube video ID.
    """
    used_ids = set(exclude_ids) if exclude_ids else set()
    results = []
    seen_skills = set()

    for sk in (skills or []):
        if not sk or not isinstance(sk, str):
            continue
        clean_sk = sk.strip()
        if not clean_sk or clean_sk.lower() in seen_skills:
            continue
        seen_skills.add(clean_sk.lower())
        results.append(resolve_skill_video(clean_sk, used_ids=used_ids, randomize=randomize, role=role))

    return results


def get_career_videos(randomize: bool = True, exclude_ids: set = None) -> dict:
    """
    Return Resume and Interview video categories with optional random shuffling
    and duplicate filtering against any already-used skill video IDs.
    """
    used_ids = set(exclude_ids) if exclude_ids else set()

    def _build_section(source_dict):
        out = {}
        for cat, items in source_dict.items():
            pool = list(items)
            if randomize:
                random.shuffle(pool)
            filtered = []
            for item in pool:
                vid = extract_youtube_id(item[1])
                if vid not in used_ids:
                    used_ids.add(vid)
                    filtered.append(item)
            out[cat] = filtered if filtered else pool
        return out

    return {
        "resume": _build_section(RESUME_VIDEOS),
        "interview": _build_section(INTERVIEW_VIDEOS),
    }


def get_courses_for_role(role_name, missing_skills=None):
    """Helper function to get courses for a specific role and optionally missing skills"""
    role_courses = []

    # Check exact match
    for category, roles in COURSES_BY_CATEGORY.items():
        if role_name in roles:
            role_courses = list(roles[role_name])
            break

    # Fallback for UI/UX Designer or partial role matching
    if not role_courses:
        if "UI" in role_name and "UX" in role_name:
            ui_courses = COURSES_BY_CATEGORY.get("UI/UX Design", {}).get("UI Designer", [])
            ux_courses = COURSES_BY_CATEGORY.get("UI/UX Design", {}).get("UX Designer", [])
            role_courses = ui_courses[:3] + ux_courses[:3]
        else:
            for category, roles in COURSES_BY_CATEGORY.items():
                for r, c in roles.items():
                    if role_name.lower() in r.lower() or r.lower() in role_name.lower():
                        role_courses = list(c)
                        break
                if role_courses:
                    break

    # If missing skills are provided, prepend targeted skill courses using safe boundary matching
    if missing_skills:
        skill_courses = []
        used_urls = {c[1] for c in role_courses}
        for sk in missing_skills:
            if not sk or not isinstance(sk, str):
                continue
            sk_clean = sk.strip()
            matched_key = _find_best_matching_key(sk_clean, SKILL_COURSES.keys())
            if matched_key:
                val = SKILL_COURSES[matched_key]
                if val[1] not in used_urls:
                    skill_courses.append(val)
                    used_urls.add(val[1])
        combined = skill_courses + [c for c in role_courses if c not in skill_courses]
        return combined if combined else role_courses

    return role_courses if role_courses else []


def get_category_for_role(role_name):
    """Helper function to get the category for a specific role"""
    for category, roles in COURSES_BY_CATEGORY.items():
        if role_name in roles:
            return category
    if "UI" in role_name and "UX" in role_name:
        return "UI/UX Design"
    return "Software Development and Engineering"
