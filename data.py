
# Data for the portfolio website

portfolio_data = {
    "name": "Reshekumar V",
    "handle": "reshekumar",
    "tagline": "Python Backend Engineer | Cloud-Native | Hardware Enthusiast",
    # The field-guide entry's "scientific name" (Aptenodytes is the emperor penguin's genus).
    "species": "Aptenodytes reshekumarii",
    # Cycled after "I'm a" in the hero.
    "roles": ["Python backend engineer", "cloud-native engineer", "hardware enthusiast"],
    "motto": "Bridging high-level logic with low-level performance.",
    "about": "I am a passionate software engineer bridging the gap between software and hardware. With a strong foundation in backend development and a keen interest in low-level systems, I build scalable, efficient, and robust solutions.",
    "profile": {
        "title": "SYSTEM ARCHITECT",
        "specs": [
            ["OS", "Linux (Ubuntu/WSL)"],
            ["Role", "Backend & Cloud-Native Engineer"],
            ["Shell", "Zsh / Bash"],
            ["Lang", "Python, Java"],
            ["Core", "Docker, Kubernetes"],
            ["Hardware", "Raspberry Pi, sensors"]
        ],
        "uptime": "19 Years",
        "status": "Building scalable infrastructure",
        "statements": [
            ["IDENTITY_VERIFIED", "I am a Backend Engineer who refuses to ignore the hardware. While others treat the server as a black box, I optimize for what's inside it."],
            ["MISSION", "Bridging the gap between high-level Python logic and low-level system performance. Whether orchestrating containers with Kubernetes or engineering efficient data structures for real-time processing, I build systems that are not just functional, but efficient."],
            ["CURRENT_OBJECTIVE", "Leveraging Linux environments to deploy scalable, containerized solutions (Docker) that solve real-world data problems."]
        ]
    },
    "skills": {
        "Tools": [{"name": "Git", "level": 95}, {"name": "VS Code", "level": 92}, {"name": "Terminal", "level": 98}],
        "Backend/Databases": [{"name": "Python", "level": 95}, {"name": "FastAPI", "level": 90}, {"name": "SQL", "level": 85}, {"name": "MongoDB", "level": 80}],
        "DevOps": [{"name": "Docker", "level": 90}, {"name": "Kubernetes", "level": 85}, {"name": "Linux", "level": 88}, {"name": "CI/CD", "level": 82}],
        "Hardware": [{"name": "Arduino", "level": 90}, {"name": "Raspberry Pi", "level": 85}, {"name": "Sensors", "level": 80}]
    },
    # One line under each skill group in the Stack section.
    "skill_blurbs": {
        "Tools": "What I have open every day.",
        "Backend/Databases": "Where requests turn into responses.",
        "DevOps": "Shipping it, and keeping it running.",
        "Hardware": "Where software meets the physical world."
    },
    "projects": [
        {
            "id": "shellsense",
            "visual": "palette",
            "name": "ShellSense",
            "type": "AI Command Agent for Windows",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/ShellSense",
            "mission": "Turn plain-language requests into system actions from one keyboard bar.",
            "tech_stack": ["Python", "FastAPI", "Groq LLM", "scikit-learn", "PyQt6", "Firestore"],
            "description": "A keyboard-first command palette for Windows, in the spirit of Spotlight or Raycast. A scikit-learn intent classifier (94% accuracy) takes the fast first pass, and a Groq LLM handles the rest.",
            "details": {
                "architecture": "A PyQt6 frosted-glass bar runs from the system tray. Each request goes through the intent classifier first and falls back to the Groq LLM. A FastAPI web dashboard on Firestore manages snippets and shortcuts, with client-side AES-GCM encryption for anything sensitive.",
                "features": [
                    "Calculations, unit, currency and timezone conversion",
                    "Recent downloads, timers and startup app cleanup",
                    "Whitelist safety layer that blocks unapproved admin commands"
                ],
                "challenges": "Letting a language model trigger system actions safely: a whitelist checked against 200+ validated parameters stops admin commands that were never approved."
            }
        },
        {
            "id": "placement-qa",
            "visual": "rag",
            "name": "Placement QA",
            "type": "Local RAG Retrieval System",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/Local_Database_QA",
            "mission": "Answer placement questions from private records without data leaving the machine.",
            "tech_stack": ["Python", "Flask", "Ollama", "ChromaDB", "Sentence-Transformers", "SQL"],
            "description": "An offline RAG system for a university placement cell. Documents, spreadsheets and records are embedded into a vector store and answered by a local LLM through Ollama.",
            "details": {
                "architecture": "Documents are chunked and embedded with Sentence-Transformers into ChromaDB. Structured questions go to SQL and open questions to vector search, then a local Ollama model writes the answer. Every query path checks the caller's role first.",
                "features": [
                    "Three roles (student, placement officer, developer) with separate portals",
                    "Row-level isolation: students only see their own records",
                    "Document manager with public and internal visibility"
                ],
                "challenges": "Keeping role checks airtight on every query path, so a student cannot pull peers' data through a clever aggregate question."
            }
        },
        {
            "id": "ai-learning-platform",
            "visual": "voice",
            "name": "AI Learning Platform",
            "type": "Talent Management / EdTech",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/Talent-Management-Platform-for-Employee-Performance-and-Career-Growth",
            "mission": "Train, test and track employees with AI in one place.",
            "tech_stack": ["Python", "Flask", "Groq (Whisper, Llama)", "NVIDIA NIM", "JavaScript", "face-api.js"],
            "description": "A training platform with document Q&A on uploaded files, AI-generated exams with webcam proctoring, and a voice assistant that chains speech-to-text, an LLM and text-to-speech.",
            "details": {
                "architecture": "A Flask MVC app with separate trainee, manager and admin portals. PDFs feed a RAG engine for Q&A and exam generation; the voice assistant uses tool calling to fetch metrics, list exams or create announcements.",
                "features": [
                    "AI exam and 6-day sprint plan generation from PDFs",
                    "Webcam proctoring with face-api.js",
                    "Voice chatbot: speech-to-text, LLM, text-to-speech"
                ],
                "challenges": "Keeping a UI with many modules consistent, solved with a reusable CSS design-token system shared across all of them."
            }
        },
        {
            "id": "campity",
            "visual": "network",
            "name": "Campity",
            "type": "Campus Digital Platform",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/Campity",
            "mission": "Solving urgent daily student problems.",
            "tech_stack": ["Python", "FastAPI", "MongoDB", "Docker"],
            "description": "An async FastAPI and MongoDB backend that matches student help requests to campus microtasks. Services are containerized with Docker and load-tested at peak traffic.",

            "details": {
                "architecture": "Microservices architecture checking in with a central auth service.",
                "features": [
                    "Real-time updates for campus events",
                    "Student marketplace for books and tools",
                    "Secure authentication system"
                ],
                "challenges": "Handling spikes in traffic during exam seasons and ensuring low-latency database queries."
            }
        },
        {
            "id": "optislot",
            "visual": "parking",
            "name": "OptiSlot",
            "type": "Smart City Infrastructure / IoT",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/Optislot",
            "mission": "Replacing hardware sensors with AI logic.",
            "tech_stack": ["Kubernetes", "Docker", "Python", "OpenCV"],
            "description": "Architected a 'Gate-Centric' system utilizing Bin-Packing algorithms to optimize parking density. Orchestrated microservices on K8s.",

            "details": {
                "architecture": "Edge-computing setup with cameras processing feeds locally before sending metadata to cloud.",
                "features": [
                    "License plate recognition",
                    "Real-time parking slot availability",
                    "Bin-packing algorithm for optimal space usage"
                ],
                "challenges": "Optimizing OpenCV models to run efficiently on low-power edge devices."
            }
        },
        {
            "id": "agent-pengu",
            "visual": "agent",
            "name": "Agent Pengu",
            "type": "Local AI Agent / Windows Automation",
            "status": "[IN DEVELOPMENT]",
            "repo": "https://github.com/VRK1106/Agent-Pengu",
            "mission": "An AI agent that lives on your laptop, not in the cloud.",
            "tech_stack": ["Python", "Ollama", "FastAPI", "Playwright", "faster-whisper", "pywin32"],
            "description": "A terminal agent with 73 real tools for Windows, driven by a local model through Ollama. Ask in plain words: it finds files, merges PDFs, runs apps and Git, and sits in meetings to hand back notes, all without data leaving the machine.",
            "details": {
                "architecture": "A router classifies each message as chat, lookup or task before any tool is offered. Lookups get read-only tools; tasks run the full agent loop behind an intent guard, with every file change snapshotted to an undo journal. A FastAPI backend exposes the same agent over REST.",
                "features": [
                    "Files, PDFs, system and Git tools with one-step undo",
                    "Joins Meet, Zoom, Teams and Webex muted, transcribes and writes notes",
                    "Local memory of people, facts and preferences in SQLite"
                ],
                "challenges": "Small local models call tools whenever tools are on the table, so routing intent first and guarding every destructive action was key to keeping it safe."
            }
        }
    ],
    "contact": {
        "linkedin": "https://www.linkedin.com/in/reshekumar-vijayakumar-008530326",
        "linkedin_label": "linkedin.com/in/reshekumar-vijayakumar",
        "email": "vrk1711@gmail.com",
        "github": "https://github.com/VRK1106",
        "github_label": "github.com/VRK1106"
    },
    "site_url": "https://vrk1711-portfolio.web.app"
}
