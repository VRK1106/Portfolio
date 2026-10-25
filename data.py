
# Data for the portfolio website

portfolio_data = {
    "name": "Reshekumar V",
    "handle": "reshekumar",
    "tagline": "Python Backend Engineer | Cloud-Native | Hardware Enthusiast",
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
        "Backend/Databases": [{"name": "Python", "level": 95}, {"name": "FastAPI", "level": 90}, {"name": "SQL", "level": 85}, {"name": "MongoDB", "level": 80}],
        "DevOps": [{"name": "Docker", "level": 90}, {"name": "Kubernetes", "level": 85}, {"name": "Linux", "level": 88}, {"name": "CI/CD", "level": 82}],
        "Hardware": [{"name": "Arduino", "level": 90}, {"name": "Raspberry Pi", "level": 85}, {"name": "Sensors", "level": 80}],
        "Tools": [{"name": "Git", "level": 95}, {"name": "VS Code", "level": 92}, {"name": "Terminal", "level": 98}]
    },
    "projects": [
        {
            "id": "campity",
            "name": "Campity",
            "type": "Campus Digital Platform",
            "status": "[DEPLOYED]",
            "mission": "Solving urgent daily student problems.",
            "tech_stack": ["Java", "Python Backend", "SQL", "Docker"],
            "description": "Engineered a scalable backend to handle high-concurrency student traffic. Containerized services for consistent deployment across dev and prod envs.",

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
            "name": "OptiSlot",
            "type": "Smart City Infrastructure / IoT",
            "status": "[DEPLOYED]",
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
            "id": "automatic-billing",
            "name": "Automatic Billing Backend",
            "type": "Retail Automation / FinTech",
            "status": "[DEPLOYED]",
            "mission": "Streamlining retail operations.",
            "tech_stack": ["Python", "Flask", "Pandas", "REST APIs"],
            "description": "Designed a robust billing engine dealing process-intensive calculation. Ensured data integrity and fast transaction processing.",

            "details": {
                "architecture": "Modular monolith using Pandas DataFrames for high-speed in-memory processing.",
                "features": [
                    "Automated tax calculation",
                    "Inventory sync via CSV/Excel",
                    "PDF Invoice generation"
                ],
                "challenges": "Optimizing DataFrame operations for large transaction volumes without a traditional database."
            }
        },
        {
            "id": "tokenwatch",
            "name": "TokenWatch",
            "type": "AI Developer Tool",
            "status": "[DEPLOYED]",
            "mission": "Silently monitor and estimate AI token consumption in real-time.",
            "tech_stack": ["React 18", "TypeScript", "Tailwind CSS", "Vite/Rollup", "Electron"],
            "description": "A dual-platform AI token usage tracker functioning as both a Browser Extension (Chrome/Brave MV3) and a Desktop Application (Electron).",
            "details": {
                "architecture": "Shared architecture built with a unified codebase utilizing React 18, Vite/Rollup for both the extension and desktop app.",
                "features": [
                    "Real-time tracking via Mutation Observers",
                    "Floating badge for usage display",
                    "Usage Limits, Analytics & threshold alerts"
                ],
                "challenges": "Offloading heavy tracking logic like js-tiktoken to a background worker for optimal performance."
            }
        }
    ],
    "contact": {
        "linkedin": "https://tinyurl.com/Reshekumar",
        "linkedin_label": "linkedin.com/in/reshekumar",
        "email": "vrk1711@gmail.com"
    },
    "site_url": "https://vrk1711-portfolio.web.app"
}
