# VR Interview Simulation — Product Requirements Document (PRD)
**Version:** 1.0.0  
**Status:** Draft  
**Last Updated:** April 2026  
**Document Owner:** Engineering Lead  

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Goals & Success Metrics](#2-goals--success-metrics)
3. [System Architecture Overview](#3-system-architecture-overview)
4. [Technology Stack](#4-technology-stack)
5. [Infrastructure & Environment Setup](#5-infrastructure--environment-setup)
6. [Phase 1 — Preparation System](#6-phase-1--preparation-system)
7. [Phase 2 — VR Client (Unity 5)](#7-phase-2--vr-client-unity-5)
8. [Phase 3 — Real-Time Audio Pipeline](#8-phase-3--real-time-audio-pipeline)
9. [Phase 4 — Node.js Backend Server](#9-phase-4--nodejs-backend-server)
10. [Phase 5 — AI Layer (Ollama + Whisper + TTS)](#10-phase-5--ai-layer-ollama--whisper--tts)
11. [Phase 6 — Interview Flow State Machine](#11-phase-6--interview-flow-state-machine)
12. [Phase 7 — Technical Assessment System](#12-phase-7--technical-assessment-system)
13. [Phase 8 — Session & Memory Management](#13-phase-8--session--memory-management)
14. [Phase 9 — Evaluation & Reporting](#14-phase-9--evaluation--reporting)
15. [Phase 10 — Avatar & VR Experience](#15-phase-10--avatar--vr-experience)
16. [API Contracts & WebSocket Events](#16-api-contracts--websocket-events)
17. [Data Models & Database Schema](#17-data-models--database-schema)
18. [Known Risks & Failure Modes](#18-known-risks--failure-modes)
19. [Testing Strategy](#19-testing-strategy)
20. [Deployment & DevOps](#20-deployment--devops)
21. [Team Roles & Responsibilities](#21-team-roles--responsibilities)
22. [Implementation Timeline](#22-implementation-timeline)
23. [Glossary](#23-glossary)

---

## 1. PROJECT OVERVIEW

### 1.1 Summary

The VR Interview Simulation is a fully offline, AI-powered virtual reality application that simulates a real job interview. A candidate wears a VR headset, sits across a desk from a lifelike AI avatar, and conducts a complete structured interview — including verbal Q&A, coding exercises on a virtual notepad, and system design on a virtual whiteboard. The AI avatar speaks, listens, reacts, and evaluates the candidate in real time.

### 1.2 Problem Statement

Traditional interview preparation tools are either text-based (not immersive), cloud-dependent (privacy risk), or require human interviewers (expensive, inconsistent). This system provides:

- A fully immersive, pressure-simulating environment
- Consistent, objective evaluation across all candidates
- Complete data privacy — no audio or data leaves the local machine
- Instant feedback and detailed scoring reports
- Scalable across multiple roles, skill levels, and companies

### 1.3 Key Stakeholders

| Role | Responsibility |
|------|----------------|
| HR / Admin | Configure job roles, upload candidate profiles, review reports |
| Candidate | Experience the VR interview |
| Engineering Team | Build and maintain the system |
| DevOps | Deployment, hardware provisioning, monitoring |

### 1.4 Scope

**In Scope:**
- VR client built in Unity 5 with OpenXR
- Real-time AI interviewer powered by Ollama (llama3.1:8b)
- Speech-to-text via Whisper Medium (local)
- Text-to-speech via Coqui TTS or ElevenLabs (configurable)
- Voice Activity Detection via Silero VAD
- Virtual pen and notepad for coding exercises
- Virtual whiteboard for system design questions
- LLaVA vision model for analyzing candidate drawings
- Session memory management with KV cache optimization
- Evaluation report generation (JSON + PDF)
- Admin dashboard for role/candidate configuration

**Out of Scope (v1.0):**
- Multi-candidate simultaneous sessions
- Cloud sync or remote access
- Mobile VR (Quest standalone without PC)
- Non-English language support
- Video recording of candidate

---

## 2. GOALS & SUCCESS METRICS

### 2.1 Primary Goals

1. **Immersion**: Candidate feels they are in a real interview within 60 seconds of entry
2. **Responsiveness**: AI responds within 1 second of candidate finishing speech
3. **Accuracy**: Speech transcription accuracy ≥ 92% on clean audio
4. **Reliability**: Zero crashes during a 30-minute session
5. **Consistency**: Same role produces comparable questions across candidates

### 2.2 Key Performance Indicators (KPIs)

| Metric | Target | Measurement Method |
|--------|--------|--------------------|
| End-to-end latency (speech end → avatar speaks) | < 1000ms | Server-side timing logs |
| Whisper transcription accuracy | ≥ 92% | Manual spot-check on test recordings |
| VAD false positive rate (noise triggered as speech) | < 5% | VAD event logs |
| Session crash rate | 0% | Error monitoring |
| VRAM peak usage (30 min session, RTX 3080) | < 8 GB | nvidia-smi logs |
| Interview report generation time (post-session) | < 30 seconds | Timed in staging |
| Avatar lip sync visual accuracy | Subjective ≥ 4/5 rating | User testing panel |

### 2.3 Non-Functional Requirements

- **Privacy**: No data transmitted to external servers (fully local)
- **Latency**: Streaming pipeline must keep perceived response under 1 second
- **Offline**: System must function with zero internet after initial model downloads
- **GPU**: Minimum supported: NVIDIA GTX 1080 8GB VRAM
- **CPU**: Minimum: 8-core processor @ 3.0GHz
- **RAM**: Minimum: 16GB system RAM

---

## 3. SYSTEM ARCHITECTURE OVERVIEW

### 3.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        VR HEADSET                               │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    UNITY 5 CLIENT                         │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │   │
│  │  │Microphone│  │ Avatar   │  │ Notepad  │  │Whitebrd │ │   │
│  │  │ Capture  │  │ LipSync  │  │ System   │  │ System  │ │   │
│  │  └────┬─────┘  └────▲─────┘  └────┬─────┘  └────┬────┘ │   │
│  │       │              │              │              │       │   │
│  │  ┌────▼──────────────┴──────────────┴──────────────▼───┐ │   │
│  │  │              WebSocket Client (Socket.io)            │ │   │
│  │  └────────────────────────┬────────────────────────────┘ │   │
│  └───────────────────────────┼──────────────────────────────┘   │
└──────────────────────────────┼──────────────────────────────────┘
                               │ 
                    Binary + JSON WebSocket
                    ws://localhost:3001
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                     NODE.JS BACKEND SERVER                       │
│                                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Socket.io│  │Silero VAD│  │ Session  │  │ Context       │  │
│  │ Server   │  │ Engine   │  │ Manager  │  │ Compressor    │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └───────┬───────┘  │
│       │              │              │                 │           │
│  ┌────▼──────────────▼──────────────▼─────────────────▼──────┐  │
│  │                  Orchestration Layer                        │  │
│  │  (routes audio → STT → LLM → TTS → Unity in sequence)     │  │
│  └────────────────────────────────────────────────────────────┘  │
│       │                    │                    │                 │
│       ▼                    ▼                    ▼                 │
│  ┌─────────┐        ┌──────────┐        ┌──────────┐            │
│  │ Whisper │        │  Ollama  │        │ Coqui    │            │
│  │ Medium  │        │llama3.1:8│        │  TTS     │            │
│  │  (STT)  │        │b + LLaVA │        │(or EL11) │            │
│  └─────────┘        └──────────┘        └──────────┘            │
│                           │                                      │
│                    ┌──────▼──────┐                               │
│                    │  KV Cache   │                               │
│                    │ (q8_0 mode) │                               │
│                    │  ~212MB/ses │                               │
│                    └─────────────┘                               │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                      MongoDB                               │  │
│  │  Sessions | Candidates | Roles | Reports | QuestionBanks  │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 Data Flow Summary

```
1.  Unity captures mic audio at 16kHz, 16-bit PCM
2.  Audio sent in 30ms chunks via WebSocket (binary)
3.  Node.js feeds chunks to Silero VAD continuously
4.  VAD detects speech start → notifies Unity (avatar listens)
5.  VAD accumulates audio in buffer during speech
6.  VAD detects speech end (1.2s silence) → flushes buffer
7.  Flushed audio segment sent to Whisper Medium → transcript
8.  Transcript cleaned (fillers removed, confidence checked)
9.  Transcript appended to session message history
10. Full message history sent to Ollama (stream: true)
11. KV cache serves cached prefix, only new tokens computed
12. Ollama streams tokens → split into sentences
13. Each sentence immediately sent to TTS → audio chunk
14. Audio chunk sent to Unity via WebSocket
15. Unity queues and plays audio chunks sequentially
16. Salsa LipSync drives avatar mouth blendshapes from audio
17. Background: silent scoring of each exchange
18. At session end: full evaluation + report generation
```

### 3.3 Communication Channels

| Channel | Protocol | Direction | Data Type |
|---------|----------|-----------|-----------|
| Audio stream | WebSocket binary | Unity → Node.js | Raw PCM bytes |
| VAD events | WebSocket JSON | Node.js → Unity | Event objects |
| AI audio response | WebSocket binary | Node.js → Unity | MP3/WAV bytes |
| Control messages | WebSocket JSON | Bidirectional | JSON events |
| Drawing submission | WebSocket JSON | Unity → Node.js | Base64 PNG |
| REST API | HTTP | Admin → Node.js | JSON |

---

## 4. TECHNOLOGY STACK

### 4.1 Full Stack Reference

| Layer | Technology | Version | Purpose | Notes |
|-------|-----------|---------|---------|-------|
| VR Engine | Unity | 5.x | 3D scene, avatar, VR input | Use OpenXR for headset agnostic support |
| VR SDK | OpenXR + OVR SDK | Latest | Headset input, haptics | Oculus SDK for grab/physics |
| Avatar | Ready Player Me | v2 | Realistic 3D human avatar | Free tier available, GLB import |
| LipSync | Salsa LipSync | v3 | Mouth sync to audio | Paid Unity asset (~$90) |
| Backend Runtime | Node.js | 20 LTS | Server-side orchestration | Use --max-old-space-size=4096 |
| WebSocket | Socket.io | 4.x | Real-time bidirectional comms | Binary support for audio |
| LLM Inference | Ollama | Latest | Local LLM server | Runs llama3.1:8b |
| Primary LLM | llama3.1:8b | Latest | AI interviewer brain | 8B params, 128K context |
| Vision LLM | LLaVA | 13b | Analyze candidate drawings | Only called on drawing submission |
| STT | Whisper | Medium | Speech to text | Run via whisper.cpp server |
| VAD | Silero VAD | v4 | Speech activity detection | @ricky0123/vad-node npm pkg |
| TTS | Coqui XTTS v2 | Latest | Text to speech (default) | Or ElevenLabs API (configurable) |
| Database | MongoDB | 7.x | Sessions, reports, roles | Local instance |
| Cache | Redis | 7.x | Session state, quick reads | Optional but recommended |
| Admin UI | React 18 | Latest | HR/admin configuration | Vite build |
| PDF Reports | Puppeteer | Latest | Report generation | HTML → PDF |
| Model Server | Ollama HTTP API | v1 | LLM access | localhost:11434 |
| OS | Ubuntu 22.04 LTS | — | Server OS | Or Windows 11 with WSL2 |
| GPU Driver | NVIDIA | ≥ 535 | CUDA support | Required for Whisper + Ollama |
| CUDA | CUDA Toolkit | 12.x | GPU acceleration | Required |

### 4.2 NPM Dependencies (Backend)

```json
{
  "dependencies": {
    "socket.io": "^4.7.0",
    "express": "^4.18.0",
    "@ricky0123/vad-node": "^0.0.19",
    "onnxruntime-node": "^1.17.0",
    "mongoose": "^8.0.0",
    "ioredis": "^5.3.0",
    "axios": "^1.6.0",
    "multer": "^1.4.5",
    "sharp": "^0.33.0",
    "pdfkit": "^0.14.0",
    "winston": "^3.11.0",
    "dotenv": "^16.3.0",
    "uuid": "^9.0.0",
    "node-fetch": "^3.3.0"
  },
  "devDependencies": {
    "jest": "^29.0.0",
    "nodemon": "^3.0.0",
    "eslint": "^8.0.0"
  }
}
```

### 4.3 Python Dependencies (Whisper server)

```
whisper-cpp-python>=0.3.0
fastapi>=0.104.0
uvicorn>=0.24.0
numpy>=1.26.0
soundfile>=0.12.1
```

### 4.4 Hardware Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| GPU | NVIDIA GTX 1080 8GB | RTX 3080 10GB+ |
| CPU | 8-core @ 3.0GHz | 12-core @ 4.0GHz |
| RAM | 16GB | 32GB |
| Storage | 50GB SSD | 100GB NVMe SSD |
| VR Headset | Oculus Quest 2 (PCVR) | Meta Quest 3 |
| Internet | Required for initial setup | Not required after setup |

### 4.5 Model Storage Requirements

| Model | Size on Disk | Download Once? |
|-------|-------------|----------------|
| llama3.1:8b (q4_K_M) | ~4.9 GB | Yes |
| llava:13b | ~8.0 GB | Yes |
| Whisper Medium | ~1.5 GB | Yes |
| Coqui XTTS v2 | ~1.9 GB | Yes |
| Silero VAD ONNX | ~2 MB | Yes |
| **Total** | **~16.3 GB** | — |

---

## 5. INFRASTRUCTURE & ENVIRONMENT SETUP

### 5.1 Initial Setup Checklist

Engineers must complete this before any development:

```bash
# 1. Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# 2. Pull required models
ollama pull llama3.1:8b
ollama pull llava:13b

# 3. Set KV cache to q8_0 (CRITICAL for memory efficiency)
# Add to /etc/environment or .bashrc:
export OLLAMA_KV_CACHE_TYPE=q8_0
export OLLAMA_FLASH_ATTENTION=1
export OLLAMA_NUM_PARALLEL=1        # One interview at a time
export OLLAMA_CONTEXT_LENGTH=8192   # Default context window

# 4. Restart Ollama with new env vars
systemctl restart ollama

# 5. Install whisper.cpp
git clone https://github.com/ggerganov/whisper.cpp
cd whisper.cpp
make -j$(nproc)
bash ./models/download-ggml-model.sh medium
# Run as HTTP server:
./server -m models/ggml-medium.bin --host 0.0.0.0 --port 8080

# 6. Install Coqui TTS
pip install TTS
tts --model_name tts_models/multilingual/multi-dataset/xtts_v2 --list_models

# 7. Install Node.js backend
cd backend/
npm install
cp .env.example .env
# Fill in .env values

# 8. Set up MongoDB
mongod --dbpath ./data/db --port 27017

# 9. Verify GPU is available
nvidia-smi
ollama ps  # Should show model loaded in VRAM
```

### 5.2 Environment Variables (.env)

```env
# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=debug

# Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b
OLLAMA_VISION_MODEL=llava:13b
OLLAMA_NUM_CTX=8192
OLLAMA_TEMPERATURE=0.7

# Whisper
WHISPER_SERVER_URL=http://localhost:8080
WHISPER_MODEL=medium
WHISPER_LANGUAGE=en

# TTS - choose one
TTS_PROVIDER=coqui          # or "elevenlabs"
COQUI_SERVER_URL=http://localhost:5002
ELEVENLABS_API_KEY=         # if using ElevenLabs

# Database
MONGODB_URI=mongodb://localhost:27017/vr_interview
REDIS_URL=redis://localhost:6379

# VAD
VAD_POSITIVE_THRESHOLD=0.8
VAD_NEGATIVE_THRESHOLD=0.3
VAD_REDEMPTION_FRAMES=8
VAD_MIN_SPEECH_DURATION_MS=300
VAD_MERGE_WINDOW_MS=800

# Session
SESSION_MAX_EXCHANGES_BEFORE_COMPRESSION=20
SESSION_KEEP_RECENT_EXCHANGES=10
SESSION_MAX_CONTEXT_TOKENS=6000

# Reports
REPORTS_OUTPUT_DIR=./reports
REPORTS_DRAWINGS_DIR=./reports/drawings
```

### 5.3 Port Map

| Service | Port | Protocol |
|---------|------|----------|
| Node.js backend | 3001 | HTTP + WS |
| Ollama | 11434 | HTTP |
| Whisper.cpp server | 8080 | HTTP |
| Coqui TTS server | 5002 | HTTP |
| MongoDB | 27017 | TCP |
| Redis | 6379 | TCP |
| Admin UI (dev) | 5173 | HTTP |


---

## 6. PHASE 1 — PREPARATION SYSTEM

### 6.1 Overview

The preparation phase happens BEFORE the candidate enters VR. HR or admin staff configure the interview through a web-based admin panel. Everything generated here is stored in MongoDB and loaded when the candidate's session starts. The goal is zero latency during the actual interview — all heavy lifting is done upfront.

### 6.2 Job Role Configuration

**Who does this:** HR / Admin  
**When:** Before scheduling the interview  
**Where:** Admin Panel (React web app)

#### 6.2.1 RoleConfig Data Model

```javascript
// MongoDB Collection: roles
{
  roleId: "uuid-v4",
  title: "Senior Node.js Engineer",
  company: "TechCorp",
  department: "Backend Engineering",
  
  requirements: {
    minExperience: 3,               // years
    requiredSkills: ["Node.js", "PostgreSQL", "System Design", "REST APIs"],
    niceToHave: ["Redis", "Kubernetes", "TypeScript"],
    responsibilities: [
      "Design and build scalable backend APIs",
      "Optimize database queries",
      "Lead technical discussions"
    ]
  },
  
  interviewConfig: {
    totalDurationMinutes: 30,
    phaseDurations: {
      opening: 3,
      gathering: 9,
      technical: 11,
      candidateQuestions: 4,
      closing: 3
    },
    difficulty: "senior",           // junior | mid | senior | lead
    codingTaskEnabled: true,
    systemDesignEnabled: true,
    behavioralQuestionsEnabled: true
  },
  
  evaluationCriteria: {
    technicalWeight: 0.4,
    communicationWeight: 0.25,
    problemSolvingWeight: 0.25,
    engagementWeight: 0.10
  },
  
  companyContext: {
    techStack: ["Node.js", "React", "PostgreSQL", "AWS"],
    teamSize: 12,
    culture: "Async-first, strong engineering culture",
    currentChallenges: "Scaling from 100K to 1M users",
    growthOpportunities: "Strong mentorship, conference budget, promotion track"
  },
  
  createdAt: "ISODate",
  updatedAt: "ISODate"
}
```

### 6.3 Question Bank Pre-Generation

**CRITICAL ENGINEERING DECISION:** Questions are pre-generated by Ollama BEFORE the interview, not during it. This eliminates any LLM latency during the interview for question selection.

#### 6.3.1 Generation Process

```javascript
// backend/services/questionBankGenerator.js
async function generateQuestionBank(roleConfig) {
  const prompt = `
    You are creating an interview question bank for: ${roleConfig.title}
    Required skills: ${roleConfig.requirements.requiredSkills.join(', ')}
    Experience level: ${roleConfig.interviewConfig.difficulty}
    
    Generate exactly this JSON structure, no other text:
    {
      "opening": ["...one question..."],
      "background": ["...5 questions about experience and projects..."],
      "technical": {
        "conceptual": ["...5 questions testing knowledge..."],
        "problemSolving": ["...3 scenario questions..."],
        "coding": ["...2 coding tasks appropriate for ${roleConfig.interviewConfig.difficulty}..."],
        "systemDesign": ["...2 system design questions if senior+..."]
      },
      "behavioral": ["...4 STAR-format behavioral questions..."],
      "situational": ["...3 situational questions..."],
      "closingFromInterviewer": ["...one closing statement..."]
    }
  `;
  
  const response = await ollama.chat({
    model: 'llama3.1:8b',
    messages: [{ role: 'user', content: prompt }],
    stream: false,
    options: { temperature: 0.6 }  // Slightly lower for consistency
  });
  
  // Parse and validate JSON
  const cleaned = response.message.content
    .replace(/```json|```/g, '').trim();
  const bank = JSON.parse(cleaned);
  
  // Validate structure
  validateQuestionBank(bank);
  
  // Store in MongoDB
  await QuestionBank.create({
    roleId: roleConfig.roleId,
    questions: bank,
    generatedAt: new Date()
  });
  
  return bank;
}
```

#### 6.3.2 Question Bank Validation Rules

```javascript
function validateQuestionBank(bank) {
  const required = ['opening', 'background', 'technical', 'behavioral', 'situational'];
  required.forEach(key => {
    if (!bank[key]) throw new Error(`Missing question category: ${key}`);
  });
  if (bank.opening.length < 1) throw new Error('Need at least 1 opening question');
  if (bank.background.length < 3) throw new Error('Need at least 3 background questions');
  if (bank.technical.coding.length < 1) throw new Error('Need at least 1 coding task');
}
```

### 6.4 Candidate Profile Ingestion

#### 6.4.1 Resume Parsing

```javascript
// backend/services/resumeParser.js
async function parseResume(pdfBuffer) {
  // Extract text from PDF
  const text = await extractTextFromPDF(pdfBuffer);
  
  // Use Ollama to structure it
  const response = await ollama.chat({
    model: 'llama3.1:8b',
    messages: [{
      role: 'user',
      content: `Extract structured data from this resume. Return ONLY JSON:
      {
        "name": "...",
        "totalExperienceYears": number,
        "currentRole": "...",
        "skills": ["..."],
        "projects": [{"name":"...","description":"...","techStack":["..."]}],
        "education": [{"degree":"...","institution":"...","year":...}],
        "workHistory": [{"company":"...","role":"...","duration":"...","highlights":["..."]}],
        "strengths": ["...inferred from resume..."],
        "potentialWeaknesses": ["...gaps or missing areas for the role..."]
      }
      
      Resume text:
      ${text}`
    }],
    stream: false
  });
  
  return JSON.parse(response.message.content.replace(/```json|```/g, '').trim());
}
```

#### 6.4.2 GitHub Profile Parsing

```javascript
async function parseGitHub(githubUsername) {
  const headers = { 'Authorization': `token ${process.env.GITHUB_TOKEN}` };
  
  // Fetch top repos
  const repos = await fetch(
    `https://api.github.com/users/${githubUsername}/repos?sort=stars&per_page=5`,
    { headers }
  ).then(r => r.json());
  
  const repoDetails = repos.map(r => ({
    name: r.name,
    description: r.description,
    language: r.language,
    stars: r.stargazers_count,
    topics: r.topics
  }));
  
  return {
    username: githubUsername,
    topRepos: repoDetails,
    primaryLanguages: extractLanguages(repos),
    activity: "active" // simplified
  };
}
```

### 6.5 System Prompt Construction

This is the most critical preparation step. The system prompt is the KV cache anchor — it must be built perfectly and never modified during the interview.

```javascript
// backend/services/promptBuilder.js
function buildSystemPrompt(candidate, role, questionBank) {
  return `You are a professional interviewer named Alex at ${role.company}.
You are interviewing ${candidate.name} for the role of ${role.title}.

CANDIDATE PROFILE:
- Experience: ${candidate.totalExperienceYears} years
- Current role: ${candidate.currentRole}
- Key skills: ${candidate.skills.join(', ')}
- Notable projects: ${candidate.projects.map(p => p.name).join(', ')}
- Inferred strengths: ${candidate.strengths.join(', ')}
- Areas to probe: ${candidate.potentialWeaknesses.join(', ')}

ROLE REQUIREMENTS:
- Required skills: ${role.requirements.requiredSkills.join(', ')}
- Experience needed: ${role.requirements.minExperience}+ years
- Level: ${role.interviewConfig.difficulty}

INTERVIEW RULES — FOLLOW STRICTLY:
1. Ask EXACTLY ONE question at a time. Never stack multiple questions.
2. Keep all responses under 3 sentences unless explaining a coding task.
3. React naturally to the candidate's answers before moving to next question.
4. Follow this phase sequence: OPENING → GATHERING → TECHNICAL → CANDIDATE_QUESTIONS → CLOSING
5. You will receive phase transition instructions in [brackets] — follow them immediately.
6. If the candidate seems stuck for more than 60 seconds, offer a hint naturally.
7. Take note of strong answers and weak answers for the evaluation.
8. Be warm but professional — this should feel like a real interview, not a test.
9. Do NOT reveal that you are an AI unless directly asked.
10. If directly asked if you are an AI, say: "I'm Alex, your interviewer today. Let's focus on the interview."

COMPANY CONTEXT (use when answering candidate questions):
- Tech stack: ${role.companyContext.techStack.join(', ')}
- Team size: ${role.companyContext.teamSize} engineers
- Culture: ${role.companyContext.culture}
- Current challenge: ${role.companyContext.currentChallenges}
- Growth: ${role.companyContext.growthOpportunities}

CURRENT PHASE: OPENING
Begin with: "${questionBank.opening[0]}"`;
}
```

**WARNING FOR ENGINEERS:** This prompt is sent to Ollama ONCE at session start and cached in KV cache. Any modification of this string mid-session causes a full KV cache miss and recompute penalty. Never modify it after the session starts.

---

## 7. PHASE 2 — VR CLIENT (UNITY 5)

### 7.1 Project Structure

```
VRInterview/
├── Assets/
│   ├── Scripts/
│   │   ├── Core/
│   │   │   ├── SessionManager.cs          # WebSocket lifecycle
│   │   │   ├── AudioStreamer.cs           # Mic capture + chunking
│   │   │   ├── AudioReceiver.cs           # Incoming audio playback queue
│   │   │   └── AppState.cs               # Global state machine
│   │   ├── Avatar/
│   │   │   ├── AvatarController.cs       # Animation state machine
│   │   │   ├── LipSyncDriver.cs          # Salsa integration
│   │   │   ├── EyeContact.cs             # Eye gaze toward candidate
│   │   │   └── AvatarReactions.cs        # Emotional reactions
│   │   ├── Environment/
│   │   │   ├── OfficeSceneLoader.cs      # Scene initialization
│   │   │   ├── AmbientAudio.cs           # Office sounds
│   │   │   └── LightingController.cs     # Dynamic lighting
│   │   ├── Interaction/
│   │   │   ├── NotepadController.cs      # Texture2D drawing surface
│   │   │   ├── PenController.cs          # OVRGrabbable pen physics
│   │   │   ├── EraserController.cs       # Erase drawing
│   │   │   ├── WhiteboardController.cs   # Large wall whiteboard
│   │   │   └── PageFlipper.cs            # Multi-page notepad
│   │   └── UI/
│   │       ├── LiveCaptions.cs           # Show transcript in VR
│   │       ├── PhaseIndicator.cs         # Dev mode: show current phase
│   │       └── ErrorDisplay.cs           # Show connection errors in VR
│   ├── Prefabs/
│   │   ├── AIAvatar.prefab
│   │   ├── InterviewDesk.prefab
│   │   ├── VRNotepad.prefab
│   │   ├── VRPen.prefab
│   │   ├── VREraser.prefab
│   │   └── Whiteboard.prefab
│   ├── Scenes/
│   │   ├── MainMenu.unity
│   │   ├── InterviewRoom.unity
│   │   └── ReportView.unity
│   └── StreamingAssets/
│       └── config.json                   # Server URLs, settings
└── Packages/
    └── manifest.json
```

### 7.2 Audio Streaming (AudioStreamer.cs)

```csharp
using UnityEngine;
using System;
using System.Collections;
using NativeWebSocket;

public class AudioStreamer : MonoBehaviour {
    
    [Header("Audio Config")]
    public int sampleRate = 16000;        // Whisper requires 16kHz
    public int chunkIntervalMs = 30;      // 30ms chunks = 480 samples
    public int recordingBufferSeconds = 60;
    
    private AudioClip micClip;
    private WebSocket webSocket;
    private int lastSamplePosition = 0;
    private bool isStreaming = false;
    private int chunkSize;
    
    void Start() {
        chunkSize = sampleRate * chunkIntervalMs / 1000; // = 480
    }
    
    public void StartStreaming(WebSocket ws) {
        webSocket = ws;
        
        // Check microphone permission
        if (Microphone.devices.Length == 0) {
            Debug.LogError("[AudioStreamer] No microphone found!");
            return;
        }
        
        // Start recording — loop buffer prevents overflow
        micClip = Microphone.Start(null, true, recordingBufferSeconds, sampleRate);
        
        // Wait for mic to warm up
        StartCoroutine(WaitForMicThenStream());
    }
    
    IEnumerator WaitForMicThenStream() {
        // Mic needs a frame to initialize
        yield return new WaitUntil(() => Microphone.GetPosition(null) > 0);
        isStreaming = true;
        StartCoroutine(StreamChunks());
    }
    
    IEnumerator StreamChunks() {
        float intervalSeconds = chunkIntervalMs / 1000f;
        
        while (isStreaming) {
            int currentPosition = Microphone.GetPosition(null);
            
            // How many new samples since last send?
            int available = currentPosition >= lastSamplePosition
                ? currentPosition - lastSamplePosition
                : (micClip.samples - lastSamplePosition) + currentPosition;
            
            // Only send if we have a full chunk
            if (available >= chunkSize) {
                float[] floatSamples = new float[chunkSize];
                micClip.GetData(floatSamples, lastSamplePosition);
                
                // Convert float32 [-1,1] to int16 [-32768,32767]
                byte[] pcmBytes = FloatArrayToInt16Bytes(floatSamples);
                
                // Send via WebSocket
                if (webSocket.State == WebSocketState.Open) {
                    await webSocket.Send(pcmBytes);
                }
                
                lastSamplePosition = (lastSamplePosition + chunkSize) % micClip.samples;
            }
            
            yield return new WaitForSeconds(intervalSeconds);
        }
    }
    
    byte[] FloatArrayToInt16Bytes(float[] samples) {
        byte[] bytes = new byte[samples.Length * 2];
        for (int i = 0; i < samples.Length; i++) {
            // Clamp to prevent clipping
            float clamped = Mathf.Clamp(samples[i], -1f, 1f);
            short int16 = (short)(clamped * 32767);
            bytes[i * 2]     = (byte)(int16 & 0xFF);
            bytes[i * 2 + 1] = (byte)((int16 >> 8) & 0xFF);
        }
        return bytes;
    }
    
    public void StopStreaming() {
        isStreaming = false;
        Microphone.End(null);
    }
}
```

### 7.3 Audio Receiver & Playback Queue (AudioReceiver.cs)

```csharp
using UnityEngine;
using System.Collections;
using System.Collections.Generic;

public class AudioReceiver : MonoBehaviour {
    
    public AudioSource avatarAudioSource;
    public LipSyncDriver lipSyncDriver;
    public AvatarController avatarController;
    
    private Queue<byte[]> audioChunkQueue = new Queue<byte[]>();
    private bool isPlaying = false;
    
    // Called by SessionManager when audio data arrives from server
    public void EnqueueAudioChunk(byte[] audioBytes) {
        audioChunkQueue.Enqueue(audioBytes);
        
        if (!isPlaying) {
            StartCoroutine(PlayQueue());
        }
    }
    
    IEnumerator PlayQueue() {
        isPlaying = true;
        avatarController.SetState(AvatarState.Speaking);
        
        while (audioChunkQueue.Count > 0) {
            byte[] chunk = audioChunkQueue.Dequeue();
            AudioClip clip = BytesToAudioClip(chunk);
            
            if (clip != null) {
                // Hand off to lip sync BEFORE playing
                lipSyncDriver.ProcessAudio(clip);
                avatarAudioSource.PlayOneShot(clip);
                
                // Wait for clip to finish before playing next
                yield return new WaitForSeconds(clip.length);
            }
        }
        
        isPlaying = false;
        avatarController.SetState(AvatarState.Listening);
    }
    
    AudioClip BytesToAudioClip(byte[] bytes) {
        // Assumes incoming bytes are 16kHz 16-bit PCM WAV
        // Convert int16 bytes back to float samples
        int sampleCount = bytes.Length / 2;
        float[] samples = new float[sampleCount];
        
        for (int i = 0; i < sampleCount; i++) {
            short int16 = (short)(bytes[i * 2] | (bytes[i * 2 + 1] << 8));
            samples[i] = int16 / 32768f;
        }
        
        AudioClip clip = AudioClip.Create("AvatarSpeech", sampleCount, 1, 16000, false);
        clip.SetData(samples, 0);
        return clip;
    }
    
    // Called when avatar must stop speaking immediately (candidate interrupts)
    public void Interrupt() {
        StopAllCoroutines();
        audioChunkQueue.Clear();
        avatarAudioSource.Stop();
        isPlaying = false;
        lipSyncDriver.Reset();
        avatarController.SetState(AvatarState.Listening);
    }
}
```

### 7.4 VR Notepad System (NotepadController.cs)

```csharp
using UnityEngine;
using System;
using System.Collections.Generic;

public class NotepadController : MonoBehaviour {
    
    [Header("Texture Settings")]
    public int textureWidth = 1024;
    public int textureHeight = 1024;
    public Color paperColor = Color.white;
    public Color lineColor = new Color(0.8f, 0.8f, 0.95f); // Light blue lines
    public int lineSpacingPixels = 42;
    
    [Header("Pen Settings")]
    public int defaultBrushSize = 6;
    public int eraserBrushSize = 24;
    
    private Texture2D drawTexture;
    private Vector2 lastPenPosition = Vector2.zero;
    private bool isPenDown = false;
    
    // Multi-page support
    private List<Texture2D> pages = new List<Texture2D>();
    private int currentPageIndex = 0;
    private int maxPages = 4;
    
    // For submission
    private WebSocket webSocket;
    private string sessionId;
    
    void Start() {
        InitializePage();
    }
    
    void InitializePage() {
        drawTexture = new Texture2D(textureWidth, textureHeight, TextureFormat.RGBA32, false);
        drawTexture.filterMode = FilterMode.Bilinear;
        
        ClearToWhite(drawTexture);
        DrawHorizontalLines(drawTexture);
        drawTexture.Apply();
        
        GetComponent<Renderer>().material.mainTexture = drawTexture;
    }
    
    void ClearToWhite(Texture2D tex) {
        Color[] pixels = new Color[textureWidth * textureHeight];
        for (int i = 0; i < pixels.Length; i++) pixels[i] = paperColor;
        tex.SetPixels(pixels);
    }
    
    void DrawHorizontalLines(Texture2D tex) {
        for (int y = lineSpacingPixels; y < textureHeight; y += lineSpacingPixels) {
            for (int x = 0; x < textureWidth; x++) {
                tex.SetPixel(x, y, lineColor);
            }
        }
    }
    
    // Called by PenController when pen tip contacts notepad
    public void OnPenContact(Vector2 textureCoord, bool isErasing = false) {
        int x = (int)(textureCoord.x * textureWidth);
        int y = (int)(textureCoord.y * textureHeight);
        
        Color inkColor = isErasing ? paperColor : Color.black;
        int brushSize = isErasing ? eraserBrushSize : defaultBrushSize;
        
        // Draw circle at current position
        DrawCircle(x, y, brushSize, inkColor);
        
        // Draw line from last position for smooth strokes
        if (isPenDown && lastPenPosition != Vector2.zero) {
            DrawLine(
                (int)(lastPenPosition.x * textureWidth),
                (int)(lastPenPosition.y * textureHeight),
                x, y, brushSize, inkColor
            );
        }
        
        isPenDown = true;
        lastPenPosition = textureCoord;
        drawTexture.Apply();
    }
    
    public void OnPenLifted() {
        isPenDown = false;
        lastPenPosition = Vector2.zero;
    }
    
    void DrawCircle(int cx, int cy, int radius, Color color) {
        for (int dx = -radius; dx <= radius; dx++) {
            for (int dy = -radius; dy <= radius; dy++) {
                if (dx * dx + dy * dy <= radius * radius) {
                    int px = Mathf.Clamp(cx + dx, 0, textureWidth - 1);
                    int py = Mathf.Clamp(cy + dy, 0, textureHeight - 1);
                    drawTexture.SetPixel(px, py, color);
                }
            }
        }
    }
    
    void DrawLine(int x0, int y0, int x1, int y1, int brushSize, Color color) {
        // Bresenham's line algorithm
        int dx = Math.Abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
        int dy = -Math.Abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
        int err = dx + dy;
        
        while (true) {
            DrawCircle(x0, y0, brushSize / 2, color);
            if (x0 == x1 && y0 == y1) break;
            int e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
    }
    
    // Submit current page to backend for AI analysis
    public async void SubmitCurrentPage() {
        byte[] pngBytes = drawTexture.EncodeToPNG();
        string base64 = Convert.ToBase64String(pngBytes);
        
        string json = JsonUtility.ToJson(new DrawingSubmission {
            type = "drawing_submit",
            sessionId = sessionId,
            pageIndex = currentPageIndex,
            imageBase64 = base64,
            timestamp = Time.time
        });
        
        if (webSocket.State == WebSocketState.Open) {
            await webSocket.SendText(json);
        }
    }
    
    public void FlipToNextPage() {
        if (currentPageIndex >= maxPages - 1) return;
        
        // Save current page
        pages[currentPageIndex] = drawTexture;
        currentPageIndex++;
        
        // Load or create next page
        if (currentPageIndex < pages.Count) {
            drawTexture = pages[currentPageIndex];
        } else {
            InitializePage();
            pages.Add(drawTexture);
        }
        
        GetComponent<Renderer>().material.mainTexture = drawTexture;
    }
}
```

### 7.5 Avatar State Machine (AvatarController.cs)

```csharp
public enum AvatarState {
    Idle,           // Before session starts
    Listening,      // Candidate is speaking
    Thinking,       // Processing — waiting for AI response
    Speaking,       // Playing TTS audio
    PositiveReact,  // Strong answer received
    NeutralReact,   // OK answer
    AskRepeat,      // Low confidence transcript
    Closing         // Interview ending
}

public class AvatarController : MonoBehaviour {
    
    public Animator animator;
    public AudioSource audioSource;
    
    private AvatarState currentState = AvatarState.Idle;
    
    // Trigger time for auto-returning to Listening after reactions
    private const float REACTION_DURATION = 1.5f;
    
    public void SetState(AvatarState newState) {
        if (currentState == newState) return;
        currentState = newState;
        
        // Reset all triggers first
        animator.ResetTrigger("idle");
        animator.ResetTrigger("listening");
        animator.ResetTrigger("thinking");
        animator.ResetTrigger("speaking");
        
        switch (newState) {
            case AvatarState.Idle:
                animator.SetTrigger("idle");
                break;
            case AvatarState.Listening:
                animator.SetTrigger("listening");     // Leans slightly forward, eye contact
                break;
            case AvatarState.Thinking:
                animator.SetTrigger("thinking");      // Slight head tilt, glances at "notes"
                break;
            case AvatarState.Speaking:
                animator.SetTrigger("speaking");      // Upright, gestures enabled
                break;
            case AvatarState.PositiveReact:
                animator.SetTrigger("positiveNod");   // Enthusiastic nod
                StartCoroutine(ReturnToStateAfter(AvatarState.Speaking, REACTION_DURATION));
                break;
            case AvatarState.AskRepeat:
                animator.SetTrigger("confused");      // Head tilt, slight frown
                break;
        }
    }
    
    IEnumerator ReturnToStateAfter(AvatarState returnState, float delay) {
        yield return new WaitForSeconds(delay);
        SetState(returnState);
    }
    
    // Called from SessionManager on VAD events from server
    public void OnVADEvent(string eventType) {
        switch (eventType) {
            case "speech_start":
                // Interrupt avatar if it's speaking
                GetComponent<AudioReceiver>().Interrupt();
                SetState(AvatarState.Listening);
                break;
            case "speech_end":
                SetState(AvatarState.Thinking);
                break;
            case "response_start":
                SetState(AvatarState.Speaking);
                break;
        }
    }
}
```

---

## 8. PHASE 3 — REAL-TIME AUDIO PIPELINE

### 8.1 Overview

This is the heart of the real-time experience. The pipeline must process audio from microphone capture to avatar speech in under 1 second. Every component runs concurrently via streams.

### 8.2 Silero VAD Integration

```javascript
// backend/services/vadEngine.js
const { VAD } = require('@ricky0123/vad-node');

class VADEngine {
  constructor(socket, sessionId) {
    this.socket = socket;
    this.sessionId = sessionId;
    this.audioBuffer = [];      // Accumulates audio during speech
    this.isSpeaking = false;
    this.speechStartTime = null;
    this.mergeTimer = null;
    this.pendingAudio = null;
    
    this.config = {
      positiveSpeechThreshold: parseFloat(process.env.VAD_POSITIVE_THRESHOLD) || 0.8,
      negativeSpeechThreshold: parseFloat(process.env.VAD_NEGATIVE_THRESHOLD) || 0.3,
      redemptionFrames: parseInt(process.env.VAD_REDEMPTION_FRAMES) || 8,
      minSpeechDuration: parseInt(process.env.VAD_MIN_SPEECH_DURATION_MS) || 300,
      mergeWindow: parseInt(process.env.VAD_MERGE_WINDOW_MS) || 800,
    };
  }
  
  async initialize() {
    this.vad = await VAD.new({
      positiveSpeechThreshold: this.config.positiveSpeechThreshold,
      negativeSpeechThreshold: this.config.negativeSpeechThreshold,
      redemptionFrames: this.config.redemptionFrames,
      
      onSpeechStart: () => this._onSpeechStart(),
      onSpeechEnd:   (audio) => this._onSpeechEnd(audio),
      onVADMisfire:  () => this._onMisfire(),
    });
    
    console.log(`[VAD:${this.sessionId}] Initialized`);
  }
  
  _onSpeechStart() {
    this.isSpeaking = true;
    this.speechStartTime = Date.now();
    this.audioBuffer = [];
    
    // Cancel any pending merge from previous speech segment
    if (this.mergeTimer) {
      clearTimeout(this.mergeTimer);
      this.mergeTimer = null;
    }
    
    // Tell Unity: avatar should switch to listening mode
    this.socket.emit('vad_event', { type: 'speech_start' });
    
    console.log(`[VAD:${this.sessionId}] Speech started`);
  }
  
  _onSpeechEnd(audio) {
    const duration = Date.now() - this.speechStartTime;
    
    // Reject very short sounds (coughs, clicks, etc.)
    if (duration < this.config.minSpeechDuration) {
      console.log(`[VAD:${this.sessionId}] Rejected short sound (${duration}ms)`);
      return;
    }
    
    this.isSpeaking = false;
    this.pendingAudio = audio;
    
    // Tell Unity: avatar should show "thinking" state
    this.socket.emit('vad_event', { type: 'speech_end' });
    
    // Merge window: wait to see if more speech follows immediately
    // This handles natural pauses like "I was... um... working on"
    this.mergeTimer = setTimeout(() => {
      this._flushAudio(this.pendingAudio);
      this.pendingAudio = null;
      this.mergeTimer = null;
    }, this.config.mergeWindow);
    
    console.log(`[VAD:${this.sessionId}] Speech ended (${duration}ms)`);
  }
  
  _onMisfire() {
    // VAD thought it heard speech but it was noise
    console.log(`[VAD:${this.sessionId}] Misfire — noise detected`);
    this.audioBuffer = [];
  }
  
  async _flushAudio(audio) {
    // Emit to orchestration layer for transcription
    this.socket.emit('__internal_audio_ready', {
      sessionId: this.sessionId,
      audio: Buffer.from(audio)
    });
  }
  
  // Main entry point — called for every 30ms chunk from Unity
  async processChunk(rawPCMBytes) {
    if (!this.vad) return;
    
    // Convert Int16 bytes to Float32 array (Silero expects Float32)
    const float32 = int16BytesToFloat32(rawPCMBytes);
    await this.vad.processAudio(float32);
  }
  
  destroy() {
    if (this.mergeTimer) clearTimeout(this.mergeTimer);
    this.vad = null;
  }
}

function int16BytesToFloat32(buffer) {
  const int16 = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.length / 2);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768.0;
  }
  return float32;
}

module.exports = VADEngine;
```

### 8.3 Whisper STT Service

```javascript
// backend/services/whisperService.js
const fetch = require('node-fetch');
const FormData = require('form-data');

class WhisperService {
  constructor() {
    this.serverUrl = process.env.WHISPER_SERVER_URL || 'http://localhost:8080';
    this.fillerPattern = /\b(um+|uh+|ah+|hmm+|er+|like,?\s|you know,?\s|basically,?\s|literally,?\s|right,?\s|so,?\s*(?=\w))\b/gi;
  }
  
  async transcribe(audioBuffer) {
    const formData = new FormData();
    
    // whisper.cpp server expects WAV format
    const wavBuffer = this._rawPCMToWAV(audioBuffer, 16000);
    formData.append('file', wavBuffer, {
      filename: 'audio.wav',
      contentType: 'audio/wav'
    });
    formData.append('response_format', 'verbose_json'); // Get confidence scores
    formData.append('language', 'en');
    formData.append('temperature', '0');  // Deterministic for accuracy
    
    const response = await fetch(`${this.serverUrl}/inference`, {
      method: 'POST',
      body: formData,
      headers: formData.getHeaders()
    });
    
    if (!response.ok) {
      throw new Error(`Whisper error: ${response.status}`);
    }
    
    const result = await response.json();
    
    return this._processResult(result);
  }
  
  _processResult(result) {
    // Calculate average confidence
    const segments = result.segments || [];
    const avgConfidence = segments.length > 0
      ? segments.reduce((sum, s) => sum + (s.avg_logprob || 0), 0) / segments.length
      : -1;
    
    // Normalize confidence to 0-1 range from log probability
    // log prob of 0 = 100% confidence, -1 = ~37% confidence
    const normalizedConfidence = Math.exp(avgConfidence);
    
    // Clean the transcript
    let text = result.text || '';
    text = this._removeFillers(text);
    text = text.replace(/\s+/g, ' ').trim();
    
    return {
      text,
      confidence: normalizedConfidence,
      isLowConfidence: normalizedConfidence < 0.4,
      rawSegments: segments,
      duration: result.duration || 0
    };
  }
  
  _removeFillers(text) {
    // Remove filler words but preserve sentence structure
    let cleaned = text.replace(this.fillerPattern, ' ');
    // Remove repeated words (stuttering): "I I I worked" → "I worked"
    cleaned = cleaned.replace(/\b(\w+)\s+\1\b/gi, '$1');
    return cleaned.replace(/\s+/g, ' ').trim();
  }
  
  _rawPCMToWAV(pcmBuffer, sampleRate) {
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * bitsPerSample / 8;
    const blockAlign = numChannels * bitsPerSample / 8;
    const dataSize = pcmBuffer.length;
    const headerSize = 44;
    
    const wav = Buffer.alloc(headerSize + dataSize);
    
    // RIFF header
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36 + dataSize, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);           // PCM chunk size
    wav.writeUInt16LE(1, 20);            // PCM format
    wav.writeUInt16LE(numChannels, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(byteRate, 28);
    wav.writeUInt16LE(blockAlign, 32);
    wav.writeUInt16LE(bitsPerSample, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(dataSize, 40);
    pcmBuffer.copy(wav, 44);
    
    return wav;
  }
}

module.exports = new WhisperService();
```

### 8.4 TTS Service (with sentence streaming)

```javascript
// backend/services/ttsService.js

class TTSService {
  constructor() {
    this.provider = process.env.TTS_PROVIDER || 'coqui';
    this.sentenceSplitter = /(?<=[.!?])\s+(?=[A-Z])/;
  }
  
  // Stream TTS sentence by sentence — don't wait for full response
  async *synthesizeStream(textStream, socket) {
    let buffer = '';
    
    for await (const token of textStream) {
      buffer += token;
      
      // Check if we have a complete sentence
      const sentences = buffer.split(this.sentenceSplitter);
      
      // Keep the last (potentially incomplete) part in buffer
      if (sentences.length > 1) {
        buffer = sentences.pop(); // Last element stays in buffer
        
        for (const sentence of sentences) {
          if (sentence.trim().length > 0) {
            const audioChunk = await this._synthesize(sentence.trim());
            // Send audio chunk to Unity immediately
            socket.emit('audio_chunk', audioChunk);
            yield audioChunk;
          }
        }
      }
    }
    
    // Flush remaining buffer
    if (buffer.trim().length > 0) {
      const audioChunk = await this._synthesize(buffer.trim());
      socket.emit('audio_chunk', audioChunk);
      yield audioChunk;
    }
  }
  
  async _synthesize(text) {
    if (this.provider === 'coqui') {
      return this._synthesizeCoqui(text);
    } else if (this.provider === 'elevenlabs') {
      return this._synthesizeElevenLabs(text);
    }
  }
  
  async _synthesizeCoqui(text) {
    const response = await fetch(`${process.env.COQUI_SERVER_URL}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        speaker_id: 'p273',        // Professional male voice
        language_id: 'en',
        speed: 1.0
      })
    });
    
    return Buffer.from(await response.arrayBuffer());
  }
  
  async _synthesizeElevenLabs(text) {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM/stream`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_turbo_v2',  // Fastest model
          voice_settings: { stability: 0.5, similarity_boost: 0.75 }
        })
      }
    );
    
    const chunks = [];
    for await (const chunk of response.body) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
}

module.exports = new TTSService();
```


---

## 9. PHASE 4 — NODE.JS BACKEND SERVER

### 9.1 Server Entry Point

```javascript
// backend/server.js
require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const { setupSocketHandlers } = require('./socket/handlers');
const { setupRESTRoutes } = require('./routes');

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: { origin: '*' },
  maxHttpBufferSize: 1e7,  // 10MB — needed for drawing submissions
  pingTimeout: 60000,
  pingInterval: 25000,
});

app.use(express.json({ limit: '10mb' }));

// REST routes (admin panel)
setupRESTRoutes(app);

// WebSocket handlers (VR client)
setupSocketHandlers(io);

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('[DB] MongoDB connected'))
  .catch(err => { console.error('[DB] Connection failed:', err); process.exit(1); });

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`[Server] Running on port ${PORT}`);
  console.log(`[Ollama] Connected to ${process.env.OLLAMA_BASE_URL}`);
  console.log(`[Whisper] Connected to ${process.env.WHISPER_SERVER_URL}`);
});
```

### 9.2 WebSocket Handler — Main Orchestrator

```javascript
// backend/socket/handlers.js
const VADEngine = require('../services/vadEngine');
const whisperService = require('../services/whisperService');
const ttsService = require('../services/ttsService');
const SessionManager = require('../services/sessionManager');
const ollamaService = require('../services/ollamaService');
const DrawingAnalyzer = require('../services/drawingAnalyzer');
const logger = require('../utils/logger');

function setupSocketHandlers(io) {
  io.on('connection', (socket) => {
    logger.info(`[WS] Client connected: ${socket.id}`);
    
    let vad = null;
    let session = null;
    
    // ─── SESSION INIT ────────────────────────────────────────
    socket.on('session_init', async ({ candidateId, roleId }) => {
      try {
        logger.info(`[Session] Init for candidate: ${candidateId}`);
        
        // Load candidate + role from DB
        session = await SessionManager.createSession(socket.id, candidateId, roleId);
        
        // Initialize VAD for this candidate
        vad = new VADEngine(socket, socket.id);
        await vad.initialize();
        
        // Prime Ollama KV cache with system prompt
        await ollamaService.primeCache(session.systemPrompt);
        
        socket.emit('session_ready', { 
          sessionId: socket.id,
          candidateName: session.candidate.name
        });
        
        // Deliver opening line (pre-scripted, instant)
        await deliverAvatarSpeech(socket, session.openingLine, session);
        
        logger.info(`[Session] Ready: ${socket.id}`);
      } catch (err) {
        logger.error(`[Session] Init failed: ${err.message}`);
        socket.emit('session_error', { message: 'Failed to initialize session' });
      }
    });
    
    // ─── AUDIO CHUNK (30ms PCM from Unity microphone) ────────
    socket.on('audio_chunk', async (rawBytes) => {
      if (!vad) return;
      try {
        await vad.processChunk(rawBytes);
      } catch (err) {
        logger.error(`[VAD] Chunk processing error: ${err.message}`);
      }
    });
    
    // ─── INTERNAL: VAD flushed complete speech segment ───────
    socket.on('__internal_audio_ready', async ({ audio }) => {
      if (!session) return;
      
      const startTime = Date.now();
      
      try {
        // Step 1: Transcribe
        const transcript = await whisperService.transcribe(audio);
        logger.info(`[STT] "${transcript.text}" (conf: ${transcript.confidence.toFixed(2)})`);
        
        // Low confidence: ask candidate to repeat
        if (transcript.isLowConfidence) {
          const repeatLine = "Sorry, I didn't quite catch that. Could you say that again?";
          await deliverAvatarSpeech(socket, repeatLine, session);
          socket.emit('vad_event', { type: 'ask_repeat' });
          return;
        }
        
        // Empty transcript (silence misdetected)
        if (!transcript.text || transcript.text.length < 3) {
          return;
        }
        
        // Show live caption in VR
        socket.emit('transcript', { text: transcript.text });
        
        // Step 2: Append to session history
        session.messages.push({ role: 'user', content: transcript.text });
        
        // Step 3: Compress history if too long
        await SessionManager.compressIfNeeded(session);
        
        // Step 4: Background scoring (non-blocking)
        SessionManager.scoreExchangeAsync(session, transcript.text).catch(e => 
          logger.warn(`[Scoring] Failed: ${e.message}`)
        );
        
        // Step 5: Stream response from Ollama → TTS → Unity
        const ollamaStream = await ollamaService.streamResponse(session.messages);
        
        let fullResponse = '';
        await ttsService.synthesizeStream(
          (async function* () {
            for await (const chunk of ollamaStream) {
              const token = chunk.message?.content || '';
              fullResponse += token;
              yield token;
            }
          })(),
          socket
        );
        
        // Step 6: Append AI response to history
        session.messages.push({ role: 'assistant', content: fullResponse });
        
        // Step 7: Check for phase transitions
        await SessionManager.checkPhaseTransition(session, fullResponse, socket);
        
        // Step 8: Save session state
        await SessionManager.persist(session);
        
        const latency = Date.now() - startTime;
        logger.info(`[Pipeline] Total latency: ${latency}ms`);
        
      } catch (err) {
        logger.error(`[Pipeline] Error: ${err.message}`);
        socket.emit('pipeline_error', { message: 'Processing error, please continue' });
      }
    });
    
    // ─── DRAWING SUBMISSION ───────────────────────────────────
    socket.on('drawing_submit', async ({ imageBase64, pageIndex }) => {
      if (!session) return;
      
      try {
        logger.info(`[Drawing] Submission from session: ${socket.id}`);
        
        // Save drawing to disk
        const drawingPath = await DrawingAnalyzer.savePNG(
          imageBase64, socket.id, pageIndex
        );
        session.drawings.push(drawingPath);
        
        // Analyze with LLaVA
        const analysis = await DrawingAnalyzer.analyze(
          imageBase64, session.messages
        );
        
        // Append analysis context and get interviewer response
        session.messages.push({
          role: 'user',
          content: `[Candidate submitted handwritten work on notepad, page ${pageIndex + 1}]`
        });
        
        const ollamaStream = await ollamaService.streamResponseWithImage(
          session.messages, imageBase64
        );
        
        let fullResponse = '';
        await ttsService.synthesizeStream(
          (async function* () {
            for await (const chunk of ollamaStream) {
              const token = chunk.message?.content || '';
              fullResponse += token;
              yield token;
            }
          })(),
          socket
        );
        
        session.messages.push({ role: 'assistant', content: fullResponse });
        
      } catch (err) {
        logger.error(`[Drawing] Analysis failed: ${err.message}`);
      }
    });
    
    // ─── PHASE OVERRIDE (admin/debug) ────────────────────────
    socket.on('force_phase', ({ phase }) => {
      if (!session) return;
      SessionManager.transitionPhase(session, phase);
      logger.info(`[Phase] Forced to: ${phase}`);
    });
    
    // ─── END INTERVIEW ────────────────────────────────────────
    socket.on('end_interview', async () => {
      if (!session) return;
      
      logger.info(`[Session] Ending: ${socket.id}`);
      
      // Deliver closing line
      const closingLine = session.questionBank.closingFromInterviewer[0];
      await deliverAvatarSpeech(socket, closingLine, session);
      
      // Generate evaluation report (post-session)
      setTimeout(async () => {
        try {
          const report = await SessionManager.generateReport(session);
          logger.info(`[Report] Generated: ${report._id}`);
          socket.emit('report_ready', { reportId: report._id });
        } catch (err) {
          logger.error(`[Report] Generation failed: ${err.message}`);
        }
      }, 2000); // Small delay for clean UX
      
      // Cleanup
      if (vad) vad.destroy();
      SessionManager.cleanup(session);
    });
    
    // ─── DISCONNECT ───────────────────────────────────────────
    socket.on('disconnect', () => {
      logger.info(`[WS] Disconnected: ${socket.id}`);
      if (vad) vad.destroy();
      if (session) SessionManager.cleanup(session);
    });
  });
}

// Helper: deliver a specific line as avatar speech
async function deliverAvatarSpeech(socket, text, session) {
  socket.emit('vad_event', { type: 'response_start' });
  
  // For pre-scripted lines, TTS the full thing (not streamed)
  const audioBuffer = await ttsService._synthesize(text);
  socket.emit('audio_chunk', audioBuffer);
  socket.emit('audio_complete');
  
  if (session) {
    session.messages.push({ role: 'assistant', content: text });
  }
}

module.exports = { setupSocketHandlers };
```

---

## 10. PHASE 5 — AI LAYER (OLLAMA + WHISPER + TTS)

### 10.1 Ollama Service

```javascript
// backend/services/ollamaService.js
const fetch = require('node-fetch');

class OllamaService {
  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'llama3.1:8b';
    this.visionModel = process.env.OLLAMA_VISION_MODEL || 'llava:13b';
  }
  
  // Prime KV cache — send system prompt once at session start
  // This means the model has already "seen" the prompt when the 
  // interview starts, and the KV vectors are cached
  async primeCache(systemPrompt) {
    await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'system', content: systemPrompt }],
        stream: false,
        options: this._defaultOptions()
      })
    });
    console.log('[Ollama] KV cache primed');
  }
  
  // Stream response for real-time TTS feeding
  async streamResponse(messages) {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
        options: this._defaultOptions()
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status} ${await response.text()}`);
    }
    
    // Return async generator of response chunks
    return this._parseStream(response.body);
  }
  
  // Vision-capable response (for drawing analysis)
  async streamResponseWithImage(messages, base64Image) {
    // Add image to last message
    const messagesWithImage = [...messages];
    const lastMsg = { ...messagesWithImage[messagesWithImage.length - 1] };
    lastMsg.images = [base64Image];
    messagesWithImage[messagesWithImage.length - 1] = lastMsg;
    
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.visionModel,  // LLaVA
        messages: messagesWithImage,
        stream: true,
        options: { ...this._defaultOptions(), temperature: 0.5 }
      })
    });
    
    return this._parseStream(response.body);
  }
  
  // Non-streaming call for background tasks (scoring, summarization)
  async complete(messages, opts = {}) {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        options: { ...this._defaultOptions(), ...opts }
      })
    });
    const data = await response.json();
    return data.message?.content || '';
  }
  
  async *_parseStream(body) {
    let buffer = '';
    for await (const chunk of body) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line);
          if (json.message?.content) yield json;
          if (json.done) return;
        } catch (e) {
          // Ignore parse errors on incomplete lines
        }
      }
    }
  }
  
  _defaultOptions() {
    return {
      num_ctx: parseInt(process.env.OLLAMA_NUM_CTX) || 8192,
      temperature: parseFloat(process.env.OLLAMA_TEMPERATURE) || 0.7,
      top_k: 40,
      top_p: 0.9,
      repeat_penalty: 1.1,
      stop: ['[INST]', '</s>', '<|end|>']  // Safety stops
    };
  }
}

module.exports = new OllamaService();
```

### 10.2 KV Cache — Critical Engineering Notes

**This section is critical. Read carefully.**

#### Why KV Cache Matters Here

Every call to Ollama with the same prefix message history will result in a KV cache HIT — meaning only the NEW messages need to be processed. For a 30-minute interview:

```
Turn 1:  Process 200 tokens (system prompt only)      → cache 200 tokens
Turn 2:  Process ~50 new tokens (user reply)          → 200 cached, 50 new
Turn 10: Process ~50 new tokens (user reply)          → 700 cached, 50 new
Turn 30: Process ~50 new tokens (user reply)          → 1800 cached, 50 new
```

Without KV cache, Turn 30 would process ~1850 tokens (full recompute). With KV cache, it only processes 50. This is the difference between 3 seconds and 150ms per turn.

#### Rules Engineers Must Follow

1. **NEVER modify any existing message in `session.messages`**. Modifications to prefix cause full KV cache miss.
2. **ALWAYS append new messages** — push to end of array only.
3. **NEVER reorder messages** in the array.
4. **The system prompt must be index [0]** always.
5. **Phase transitions are injected as new system messages** appended to the array, not modifications to index [0].
6. **If you must change context** — do so by appending a new `{role: 'system', content: '...'}` message.

#### Memory Footprint

```
KV cache size formula for llama3.1:8b:
Size = layers × kv_heads × head_dim × tokens × 2(K+V) × bytes_per_value

With q8_0:
= 32 × 8 × 128 × token_count × 2 × 1 byte
= 65,536 × token_count bytes

At 30 min (6,450 tokens): 65,536 × 6,450 = ~406 MB
With q8_0 quantization:   ~203 MB (50% saving)
```

Set this environment variable before starting Ollama:
```bash
OLLAMA_KV_CACHE_TYPE=q8_0 ollama serve
```

---

## 11. PHASE 6 — INTERVIEW FLOW STATE MACHINE

### 11.1 Phase Definitions

```javascript
// backend/services/sessionManager.js

const INTERVIEW_PHASES = {
  OPENING: {
    id: 'OPENING',
    durationMinutes: 3,
    focus: 'Warm introduction, explain interview structure',
    questionCategories: ['opening'],
    transitionTrigger: 'After candidate self-introduction is complete',
    nextPhase: 'GATHERING'
  },
  GATHERING: {
    id: 'GATHERING', 
    durationMinutes: 9,
    focus: 'Background, experience, projects, behavioral questions',
    questionCategories: ['background', 'behavioral', 'situational'],
    transitionTrigger: 'After 3-4 exchanges covering background',
    nextPhase: 'TECHNICAL'
  },
  TECHNICAL: {
    id: 'TECHNICAL',
    durationMinutes: 11,
    focus: 'Technical knowledge, coding task, system design',
    questionCategories: ['technical.conceptual', 'technical.coding', 'technical.systemDesign'],
    transitionTrigger: 'After coding task reviewed and technical questions complete',
    nextPhase: 'CANDIDATE_QUESTIONS'
  },
  CANDIDATE_QUESTIONS: {
    id: 'CANDIDATE_QUESTIONS',
    durationMinutes: 4,
    focus: 'Candidate asks questions about the role and company',
    questionCategories: [],
    transitionTrigger: 'After candidate says they have no more questions',
    nextPhase: 'CLOSING'
  },
  CLOSING: {
    id: 'CLOSING',
    durationMinutes: 3,
    focus: 'Formal close, next steps',
    questionCategories: ['closingFromInterviewer'],
    transitionTrigger: 'Automatic after closing delivered',
    nextPhase: null
  }
};
```

### 11.2 Phase Transition Logic

```javascript
class SessionManager {
  
  static async checkPhaseTransition(session, latestAIResponse, socket) {
    const currentPhase = session.phase;
    const elapsed = (Date.now() - session.phaseStartTime) / 1000 / 60; // minutes
    const phaseConfig = INTERVIEW_PHASES[currentPhase];
    
    // Time-based transition guard
    if (elapsed < phaseConfig.durationMinutes * 0.7) {
      return; // Too early to transition
    }
    
    // Check if Ollama naturally moved to the next phase
    // (detect transition phrases in AI response)
    const transitionPhrases = {
      'GATHERING→TECHNICAL': ['now let\'s talk technical', 'move on to some technical', 'let\'s test your'],
      'TECHNICAL→CANDIDATE_QUESTIONS': ['that\'s all from my side', 'any questions for me', 'questions about the role'],
      'CANDIDATE_QUESTIONS→CLOSING': ['great questions', 'no more questions', 'let\'s wrap up']
    };
    
    const transitionKey = `${currentPhase}→${phaseConfig.nextPhase}`;
    const phrases = transitionPhrases[transitionKey] || [];
    const responseLC = latestAIResponse.toLowerCase();
    
    const transitionDetected = phrases.some(phrase => responseLC.includes(phrase));
    
    // Force transition if time exceeded
    const timeExceeded = elapsed >= phaseConfig.durationMinutes * 1.2;
    
    if (transitionDetected || timeExceeded) {
      await SessionManager.transitionPhase(session, phaseConfig.nextPhase, socket);
    }
  }
  
  static async transitionPhase(session, newPhase, socket) {
    if (!newPhase || !INTERVIEW_PHASES[newPhase]) return;
    
    const oldPhase = session.phase;
    session.phase = newPhase;
    session.phaseStartTime = Date.now();
    
    // Inject phase context as NEW message (append-only — preserves KV cache)
    session.messages.push({
      role: 'system',
      content: `[PHASE TRANSITION: You are now in ${newPhase} phase. ${INTERVIEW_PHASES[newPhase].focus}. Continue naturally.]`
    });
    
    // Notify Unity for any UI/atmosphere changes
    if (socket) {
      socket.emit('phase_change', { from: oldPhase, to: newPhase });
    }
    
    console.log(`[Phase] ${oldPhase} → ${newPhase}`);
  }
  
  // Rolling summary compression
  static async compressIfNeeded(session) {
    const maxExchanges = parseInt(process.env.SESSION_MAX_EXCHANGES_BEFORE_COMPRESSION) || 20;
    const keepRecent = parseInt(process.env.SESSION_KEEP_RECENT_EXCHANGES) || 10;
    
    // Count non-system messages
    const exchangeMessages = session.messages.filter(m => m.role !== 'system');
    
    if (exchangeMessages.length < maxExchanges * 2) return; // *2 because each exchange = user+assistant
    
    // Identify messages to compress (all except system prompt + last N exchanges)
    const systemMessages = session.messages.filter(m => m.role === 'system');
    const nonSystemMessages = session.messages.filter(m => m.role !== 'system');
    
    const toCompress = nonSystemMessages.slice(0, -keepRecent * 2);
    const toKeep = nonSystemMessages.slice(-keepRecent * 2);
    
    if (toCompress.length === 0) return;
    
    // Ask Ollama to summarize the old exchanges
    const summaryText = await ollamaService.complete([{
      role: 'user',
      content: `Summarize these interview exchanges concisely in under 100 words. 
      Focus on: what the candidate has revealed about their experience, strengths, and any gaps.
      ${JSON.stringify(toCompress)}`
    }], { temperature: 0.3 });
    
    // Rebuild message array: [system prompt] + [summary] + [recent messages]
    session.messages = [
      session.messages[0],  // System prompt ALWAYS stays at index 0
      ...systemMessages.slice(1), // Any phase transition messages
      { role: 'system', content: `[Summary of earlier interview: ${summaryText}]` },
      ...toKeep
    ];
    
    console.log(`[Compress] Reduced ${toCompress.length} messages to 1 summary`);
  }
  
  // Background scoring (fire and forget)
  static async scoreExchangeAsync(session, candidateAnswer) {
    try {
      const lastQuestion = session.messages
        .filter(m => m.role === 'assistant')
        .slice(-2, -1)[0]?.content || 'Unknown question';
      
      const scoreJson = await ollamaService.complete([{
        role: 'user',
        content: `Rate this interview answer. Return ONLY valid JSON, nothing else.
        Question: "${lastQuestion}"
        Answer: "${candidateAnswer}"
        Phase: ${session.phase}
        
        {"score": 1-10, "dimension": "technical|behavioral|communication", 
         "strength": "one sentence", "gap": "one sentence or null"}`
      }], { temperature: 0.2 });
      
      const score = JSON.parse(scoreJson.replace(/```json|```/g, '').trim());
      session.scores.push({
        ...score,
        question: lastQuestion,
        answer: candidateAnswer,
        phase: session.phase,
        timestamp: Date.now()
      });
    } catch (e) {
      // Scoring failure is non-fatal — interview continues
      console.warn(`[Scoring] Parse failed: ${e.message}`);
    }
  }
}
```

---

## 12. PHASE 7 — TECHNICAL ASSESSMENT SYSTEM

### 12.1 Coding Task Delivery

When the session enters TECHNICAL phase and a coding task is due, the avatar delivers it verbally and optionally sends a text version to display in VR.

```javascript
// In the TECHNICAL phase, Ollama will naturally ask a coding question
// from the pre-generated question bank. When detected, Unity activates
// the notepad/whiteboard system.

// Detection: when AI response contains coding task keywords,
// Node.js emits an event to Unity
function detectCodingTask(aiResponse) {
  const codingKeywords = [
    'write a function', 'implement', 'code a', 'write code',
    'on the notepad', 'go ahead and write', 'can you code'
  ];
  return codingKeywords.some(k => aiResponse.toLowerCase().includes(k));
}

// If detected:
if (detectCodingTask(fullResponse)) {
  socket.emit('activate_notepad', {
    taskDescription: fullResponse,
    timeAllowedSeconds: 300 // 5 minutes
  });
}
```

### 12.2 Drawing Analyzer (LLaVA Integration)

```javascript
// backend/services/drawingAnalyzer.js
const path = require('path');
const fs = require('fs').promises;

class DrawingAnalyzer {
  
  async savePNG(base64Image, sessionId, pageIndex) {
    const dir = process.env.REPORTS_DRAWINGS_DIR || './reports/drawings';
    await fs.mkdir(dir, { recursive: true });
    
    const filename = `${sessionId}_page${pageIndex}_${Date.now()}.png`;
    const filepath = path.join(dir, filename);
    
    const buffer = Buffer.from(base64Image, 'base64');
    await fs.writeFile(filepath, buffer);
    
    return filepath;
  }
  
  async analyze(base64Image, conversationHistory) {
    // First: get LLaVA to describe what it sees
    const describeResponse = await ollamaService.complete(
      [
        ...conversationHistory.slice(-4), // Last 2 exchanges for context
        {
          role: 'user',
          content: 'Describe exactly what is written or drawn on this notepad. Be specific about code, diagrams, text, formulas, or drawings you see.',
          images: [base64Image]
        }
      ],
      { temperature: 0.1 }  // Low temp for accurate description
    );
    
    return {
      description: describeResponse,
      analyzedAt: new Date()
    };
  }
}

module.exports = new DrawingAnalyzer();
```

### 12.3 Whiteboard vs Notepad Decision

| Feature | Notepad | Whiteboard |
|---------|---------|------------|
| Size | A5 (desk) | A0 (wall-mounted) |
| Use case | Code, calculations, short answers | System design diagrams |
| Pages | 4 pages | Single large canvas |
| Activation | Always available | Activated by avatar on system design question |
| Submission | Button on notepad or voice "done" | Voice command or gesture |
| Analysis | LLaVA via Node.js | LLaVA via Node.js |

---

## 13. PHASE 8 — SESSION & MEMORY MANAGEMENT

### 13.1 Session Data Model

```javascript
// In-memory session object (also persisted to MongoDB periodically)
class InterviewSession {
  constructor({ candidateId, roleId, systemPrompt, questionBank, candidate, role }) {
    this.sessionId = uuid();
    this.socketId = null;
    
    // Participants
    this.candidate = candidate;
    this.role = role;
    
    // Interview state
    this.phase = 'OPENING';
    this.phaseStartTime = Date.now();
    this.startTime = Date.now();
    
    // ⚠️ CRITICAL: messages array — KV cache anchor
    // Index 0 is ALWAYS the system prompt — never move or modify it
    this.messages = [
      { role: 'system', content: systemPrompt }
    ];
    
    // Pre-generated content
    this.questionBank = questionBank;
    this.openingLine = questionBank.opening[0];
    
    // Tracking
    this.scores = [];
    this.drawings = [];
    this.candidateNotes = [];
    this.questionsAsked = [];
    
    // Compression state
    this.compressionCount = 0;
    this.lastCompressedAt = null;
  }
}
```

### 13.2 Context Window Budget

```
Total num_ctx: 8,192 tokens

Budget allocation:
┌─────────────────────────────────────────┐
│ System prompt                ~200 tokens │
│ Phase transition messages    ~100 tokens │
│ Rolling summary (if active)  ~100 tokens │
│ Recent exchanges (10 turns)  ~2,000 tok  │
│ Safety buffer                ~5,792 tok  │
└─────────────────────────────────────────┘

A 30-minute interview generates ~6,450 tokens total.
Without compression: 6,450 / 8,192 = 78% of context used ✅
With compression active: Never exceeds ~2,500 tokens ✅
```

### 13.3 Session Persistence

```javascript
// Periodic save every 60 seconds in case of crash
setInterval(async () => {
  if (session) {
    await InterviewSessionModel.findOneAndUpdate(
      { sessionId: session.sessionId },
      {
        messages: session.messages,
        scores: session.scores,
        phase: session.phase,
        lastSavedAt: new Date()
      },
      { upsert: true }
    );
  }
}, 60000);
```

---

## 14. PHASE 9 — EVALUATION & REPORTING

### 14.1 Report Generation

```javascript
// backend/services/reportGenerator.js
async function generateReport(session) {
  const durationMinutes = Math.round((Date.now() - session.startTime) / 60000);
  
  // Build evaluation prompt
  const evaluationPrompt = `
You conducted a ${durationMinutes}-minute interview for ${session.role.title}.
Candidate: ${session.candidate.name}

Full interview transcript:
${session.messages.filter(m => m.role !== 'system').map(m => 
  `[${m.role.toUpperCase()}]: ${m.content}`
).join('\n')}

Individual question scores collected:
${JSON.stringify(session.scores, null, 2)}

Generate a comprehensive evaluation. Return ONLY valid JSON:
{
  "overallScore": 1-10,
  "scores": {
    "technical": 1-10,
    "communication": 1-10,
    "problemSolving": 1-10,
    "engagement": 1-10,
    "attitude": 1-10
  },
  "strengths": ["list of specific observed strengths"],
  "gaps": ["list of specific observed weaknesses or gaps"],
  "standoutMoments": ["specific moments that impressed"],
  "redFlags": ["specific concerns if any, or empty array"],
  "hiringRecommendation": "STRONG_HIRE|HIRE|MAYBE|NO_HIRE",
  "recommendationReason": "One paragraph explaining the recommendation",
  "suggestedNextSteps": ["list of next steps"],
  "feedbackForCandidate": "Constructive paragraph for the candidate",
  "interviewerNotes": "Internal notes for the hiring team"
}`;

  const reportJson = await ollamaService.complete(
    [{ role: 'user', content: evaluationPrompt }],
    { temperature: 0.3, num_ctx: 8192 }
  );
  
  const evaluation = JSON.parse(reportJson.replace(/```json|```/g, '').trim());
  
  // Calculate weighted overall score
  const weights = session.role.evaluationCriteria;
  evaluation.weightedScore = (
    evaluation.scores.technical * weights.technicalWeight +
    evaluation.scores.communication * weights.communicationWeight +
    evaluation.scores.problemSolving * weights.problemSolvingWeight +
    evaluation.scores.engagement * weights.engagementWeight
  ).toFixed(1);
  
  // Save to MongoDB
  const report = await InterviewReport.create({
    sessionId: session.sessionId,
    candidateId: session.candidate._id,
    roleId: session.role.roleId,
    candidateName: session.candidate.name,
    roleName: session.role.title,
    duration: durationMinutes,
    evaluation,
    drawings: session.drawings,
    transcript: session.messages,
    scores: session.scores,
    generatedAt: new Date()
  });
  
  // Generate PDF
  await generatePDFReport(report);
  
  return report;
}
```

### 14.2 Report Structure

```
Interview Evaluation Report
─────────────────────────────────────────
Candidate: Arjun Sharma
Role: Senior Node.js Engineer
Date: April 2026
Duration: 28 minutes
Interviewer: AI (Alex) via VR Simulation

OVERALL SCORE: 7.8 / 10
RECOMMENDATION: HIRE

DIMENSION SCORES
┌──────────────────────┬───────┬──────────┐
│ Dimension            │ Score │ Weight   │
├──────────────────────┼───────┼──────────┤
│ Technical            │ 7.5   │ 40%      │
│ Communication        │ 8.0   │ 25%      │
│ Problem Solving      │ 7.0   │ 25%      │
│ Engagement           │ 9.0   │ 10%      │
└──────────────────────┴───────┴──────────┘

STRENGTHS
• Strong grasp of Node.js event loop and async patterns
• Excellent communication — explained complex ideas clearly
• Showed great curiosity, asked insightful questions
• Demonstrated experience with real production systems

GAPS
• System design: database sharding strategy was vague
• Algorithm complexity analysis needs improvement
• No experience with distributed systems (acceptable for level)

HIRING RECOMMENDATION: HIRE
The candidate demonstrates solid backend engineering fundamentals
with strong communication skills. The system design gaps are
expected for this experience level and can be mentored.

NEXT STEPS
1. Technical reference check with previous manager
2. Meet-the-team session with backend engineers
3. Offer pending reference check completion
```

---

## 15. PHASE 10 — AVATAR & VR EXPERIENCE

### 15.1 Avatar Setup

**Avatar Source:** Ready Player Me (readyplayer.me)
- Create a professional-looking avatar (suit, business casual)
- Export as `.glb` format
- Import into Unity via GLTFUtility or built-in importer
- Configure humanoid rig in Unity Animator

**LipSync:** Salsa LipSync Suite
- Integrates with AudioSource component
- Drives facial blendshapes in real-time from audio
- Must process each AudioClip before or during playback

### 15.2 Animation State Machine

```
Unity Animator Controller:
                    ┌─────────┐
                    │  IDLE   │ ←──────────────────┐
                    └────┬────┘                    │
                         │ session_ready           │
                         ▼                         │
                    ┌──────────┐                   │
                    │LISTENING │◄──── speech_start  │
                    └────┬─────┘                   │
                         │ speech_end              │
                         ▼                         │
                    ┌──────────┐                   │
                    │ THINKING │                   │
                    └────┬─────┘                   │
                         │ response_start          │
                         ▼                         │
                    ┌──────────┐                   │
                    │ SPEAKING │ ──── audio_complete┘
                    └──────────┘
```

### 15.3 Eye Contact System

```csharp
// EyeContact.cs — avatar looks at candidate's camera
public class EyeContact : MonoBehaviour {
    
    public Transform leftEye;
    public Transform rightEye;
    public Transform headBone;
    public Transform candidateCamera;   // Main VR camera
    
    [Range(0f, 1f)]
    public float eyeWeight = 0.7f;
    [Range(0f, 1f)]
    public float headWeight = 0.3f;
    
    private float blinkTimer;
    private bool isBlinking;
    
    void LateUpdate() {
        // Rotate eyes toward candidate
        Vector3 target = candidateCamera.position;
        
        Quaternion eyeRotation = Quaternion.LookRotation(
            target - leftEye.position
        );
        leftEye.rotation = Quaternion.Slerp(
            leftEye.rotation, eyeRotation, Time.deltaTime * 5f
        );
        rightEye.rotation = Quaternion.Slerp(
            rightEye.rotation, eyeRotation, Time.deltaTime * 5f
        );
        
        // Subtle head movement
        Quaternion headRotation = Quaternion.LookRotation(
            target - headBone.position
        );
        headBone.rotation = Quaternion.Slerp(
            headBone.rotation, headRotation, Time.deltaTime * 2f
        );
        
        // Natural blinking
        HandleBlinking();
    }
    
    void HandleBlinking() {
        blinkTimer -= Time.deltaTime;
        if (blinkTimer <= 0f) {
            StartCoroutine(Blink());
            blinkTimer = UnityEngine.Random.Range(2f, 6f);
        }
    }
    
    IEnumerator Blink() {
        // Use facial blend shapes to animate blink
        // SkinnedMeshRenderer.SetBlendShapeWeight(blinkIndex, 100f);
        yield return new WaitForSeconds(0.1f);
        // SkinnedMeshRenderer.SetBlendShapeWeight(blinkIndex, 0f);
    }
}
```

### 15.4 Office Environment

**Assets Required:**
- ProBuilder (free, Unity Package Manager) — build room structure
- Unity Asset Store — Furniture Pack (free tier available)
- HDRI Haven — office window background
- Freesound.org — ambient office sounds

**Scene Setup Checklist:**
- [ ] Room dimensions: 6m × 5m × 3m
- [ ] Large desk between avatar and candidate
- [ ] Window with daylight HDRI backdrop
- [ ] Bookshelf on wall behind avatar
- [ ] Subtle ambient audio (ventilation hum, distant keyboard)
- [ ] Warm overhead lighting (3200K color temp)
- [ ] Notepad + pen on desk within reach
- [ ] Whiteboard on side wall
- [ ] Name placard on desk: "Alex — Senior Engineer"

---

## 16. API CONTRACTS & WEBSOCKET EVENTS

### 16.1 WebSocket Events Reference

#### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `session_init` | `{ candidateId, roleId }` | Start interview session |
| `audio_chunk` | `Buffer (binary)` | 30ms PCM audio chunk |
| `drawing_submit` | `{ imageBase64, pageIndex }` | Notepad drawing submission |
| `force_phase` | `{ phase }` | Admin debug: force phase transition |
| `end_interview` | `{}` | Signal end of interview |

#### Server → Client (Unity)

| Event | Payload | Description |
|-------|---------|-------------|
| `session_ready` | `{ sessionId, candidateName }` | Session initialized |
| `session_error` | `{ message }` | Fatal session error |
| `vad_event` | `{ type: 'speech_start'\|'speech_end'\|'response_start'\|'ask_repeat' }` | Avatar state change |
| `audio_chunk` | `Buffer (binary)` | Avatar speech audio (WAV PCM) |
| `audio_complete` | `{}` | Avatar finished speaking |
| `transcript` | `{ text }` | Live caption text |
| `phase_change` | `{ from, to }` | Phase transition occurred |
| `activate_notepad` | `{ taskDescription, timeAllowedSeconds }` | Show notepad for coding task |
| `report_ready` | `{ reportId }` | Post-interview report available |
| `pipeline_error` | `{ message }` | Non-fatal processing error |

### 16.2 REST API (Admin Panel)

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/roles` | Create a new job role |
| `GET` | `/api/roles` | List all roles |
| `GET` | `/api/roles/:id` | Get role details |
| `PUT` | `/api/roles/:id` | Update role |
| `POST` | `/api/roles/:id/generate-questions` | Pre-generate question bank |
| `POST` | `/api/candidates` | Create candidate profile |
| `POST` | `/api/candidates/:id/resume` | Upload + parse resume (multipart) |
| `GET` | `/api/candidates/:id` | Get candidate profile |
| `GET` | `/api/reports` | List all reports |
| `GET` | `/api/reports/:id` | Get specific report (JSON) |
| `GET` | `/api/reports/:id/pdf` | Download report as PDF |
| `GET` | `/api/sessions/active` | List active sessions |
| `DELETE` | `/api/sessions/:id` | Force terminate a session |

---

## 17. DATA MODELS & DATABASE SCHEMA

### 17.1 MongoDB Collections

```javascript
// Collection: candidates
{
  _id: ObjectId,
  name: String,
  email: String,
  phone: String,
  resumePath: String,         // Path to uploaded PDF
  githubUsername: String,
  parsedProfile: {
    totalExperienceYears: Number,
    currentRole: String,
    skills: [String],
    projects: [{
      name: String,
      description: String,
      techStack: [String]
    }],
    education: [Object],
    workHistory: [Object],
    strengths: [String],
    potentialWeaknesses: [String]
  },
  scheduledInterviews: [ObjectId], // refs to sessions
  createdAt: Date,
  updatedAt: Date
}

// Collection: roles
{
  _id: ObjectId,
  roleId: String,              // UUID
  title: String,
  company: String,
  requirements: Object,
  interviewConfig: Object,
  evaluationCriteria: Object,
  companyContext: Object,
  questionBankId: ObjectId,
  createdAt: Date
}

// Collection: questionbanks
{
  _id: ObjectId,
  roleId: String,
  questions: {
    opening: [String],
    background: [String],
    technical: {
      conceptual: [String],
      problemSolving: [String],
      coding: [String],
      systemDesign: [String]
    },
    behavioral: [String],
    situational: [String],
    closingFromInterviewer: [String]
  },
  generatedAt: Date
}

// Collection: interviewsessions
{
  _id: ObjectId,
  sessionId: String,           // UUID matches socket session
  candidateId: ObjectId,
  roleId: String,
  phase: String,
  messages: [{ role: String, content: String }],
  scores: [Object],
  drawings: [String],          // File paths
  startTime: Date,
  endTime: Date,
  lastSavedAt: Date,
  status: String               // active | completed | abandoned
}

// Collection: interviewreports
{
  _id: ObjectId,
  sessionId: String,
  candidateId: ObjectId,
  roleId: String,
  candidateName: String,
  roleName: String,
  duration: Number,            // minutes
  evaluation: {
    overallScore: Number,
    weightedScore: Number,
    scores: Object,
    strengths: [String],
    gaps: [String],
    standoutMoments: [String],
    redFlags: [String],
    hiringRecommendation: String,
    recommendationReason: String,
    suggestedNextSteps: [String],
    feedbackForCandidate: String,
    interviewerNotes: String
  },
  drawings: [String],
  transcript: [Object],
  scores: [Object],
  pdfPath: String,
  generatedAt: Date
}
```

---

## 18. KNOWN RISKS & FAILURE MODES

### 18.1 Critical Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| Ollama KV cache miss mid-session | Medium | High — 3s+ latency spike | Never modify message array prefix. Add monitoring. |
| Whisper transcription failure | Low | Medium — silent avatar | Fallback: avatar says "I didn't catch that" |
| TTS service crash | Low | High — no voice output | Run TTS as systemd service with restart policy |
| WebSocket disconnect mid-interview | Medium | High — session lost | Periodic session save to MongoDB every 60s |
| VAD false positive rate too high | Medium | Medium — avatar interrupts | Tune thresholds in .env, test in target environment |
| GPU VRAM exhaustion | Low | Critical — system crash | Monitor with nvidia-smi, enforce num_ctx limit |
| LLaVA misreads drawing | High | Low — wrong feedback | LLaVA is supplementary; avatar can ask candidate to explain |
| Candidate accent reduces accuracy | Medium | Medium | Use whisper-medium not whisper-tiny; test with accents |
| Interview phase stuck | Medium | Medium | Time-based forced transitions as safety net |

### 18.2 Failure Handling Code

```javascript
// Global error handler for WebSocket pipeline
process.on('unhandledRejection', (reason, promise) => {
  logger.error(`[CRITICAL] Unhandled Rejection: ${reason}`);
  // Don't crash — log and continue
});

// Whisper timeout guard
async function transcribeWithTimeout(audio, timeoutMs = 5000) {
  return Promise.race([
    whisperService.transcribe(audio),
    new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Whisper timeout')), timeoutMs)
    )
  ]).catch(err => {
    logger.warn(`[STT] Failed: ${err.message} — using fallback`);
    return { text: '', confidence: 0, isLowConfidence: true };
  });
}

// TTS fallback
async function synthesizeWithFallback(text, socket) {
  try {
    return await ttsService._synthesize(text);
  } catch (err) {
    logger.error(`[TTS] Failed: ${err.message}`);
    // Emit text-only — Unity shows it as caption, avatar does gestures
    socket.emit('tts_fallback', { text });
    return null;
  }
}

// Ollama connection health check
setInterval(async () => {
  try {
    await fetch(`${process.env.OLLAMA_BASE_URL}/api/tags`);
  } catch (e) {
    logger.error('[Ollama] Health check failed — model may have crashed');
    // Alert all active sessions
  }
}, 30000);
```

### 18.3 Common Engineering Mistakes to Avoid

1. **DO NOT** set `num_ctx` to 32768 by default. It pre-allocates VRAM even if unused. Set 8192.
2. **DO NOT** send the full session message history from Unity. Only the backend manages message history.
3. **DO NOT** modify `session.messages[0]` (the system prompt) after session start. It will bust the KV cache.
4. **DO NOT** parse Ollama streaming responses as JSON directly — they are newline-delimited JSON, not arrays.
5. **DO NOT** run Whisper and Ollama in the same process. They both use GPU. Run separately.
6. **DO NOT** send audio chunks larger than 50ms to VAD. Silero VAD is optimized for 30ms chunks.
7. **DO NOT** call TTS on individual tokens. Buffer to sentence boundaries first.
8. **DO NOT** block the main Node.js event loop with synchronous operations.
9. **DO NOT** call LLaVA for every audio message. Only call it when a drawing is submitted.
10. **DO NOT** store base64 images in MongoDB. Save as files, store path in DB.

---

## 19. TESTING STRATEGY

### 19.1 Unit Tests

```javascript
// tests/unit/whisperService.test.js
describe('WhisperService', () => {
  test('removes filler words', () => {
    const service = new WhisperService();
    const input = "I um worked at a startup uh for like three years";
    const cleaned = service._removeFillers(input);
    expect(cleaned).toBe("I worked at a startup for three years");
  });
  
  test('handles low confidence correctly', () => {
    const result = service._processResult({
      text: "some text",
      segments: [{ avg_logprob: -2.5 }] // Very low confidence
    });
    expect(result.isLowConfidence).toBe(true);
  });
});

// tests/unit/sessionManager.test.js
describe('SessionManager', () => {
  test('never modifies index 0 during compression', async () => {
    const session = createMockSession();
    const originalSystemPrompt = session.messages[0].content;
    
    // Add many messages to trigger compression
    for (let i = 0; i < 50; i++) {
      session.messages.push({ role: 'user', content: `message ${i}` });
      session.messages.push({ role: 'assistant', content: `response ${i}` });
    }
    
    await SessionManager.compressIfNeeded(session);
    
    expect(session.messages[0].content).toBe(originalSystemPrompt);
  });
  
  test('phase transition appends not modifies', async () => {
    const session = createMockSession();
    const lengthBefore = session.messages.length;
    
    await SessionManager.transitionPhase(session, 'TECHNICAL', null);
    
    expect(session.messages.length).toBe(lengthBefore + 1);
    expect(session.messages[session.messages.length - 1].role).toBe('system');
  });
});
```

### 19.2 Integration Tests

```javascript
// tests/integration/pipeline.test.js
describe('Audio Pipeline Integration', () => {
  test('full pipeline: audio → transcript → response', async () => {
    const mockSocket = createMockSocket();
    const session = await SessionManager.createSession(
      'test-socket', 'candidate-1', 'role-1'
    );
    
    // Simulate 2 seconds of silence WAV
    const silenceAudio = generateSilenceWAV(2000);
    const transcript = await whisperService.transcribe(silenceAudio);
    
    expect(transcript.text).toBe('');
    expect(transcript.isLowConfidence).toBe(true);
  }, 10000); // 10s timeout for actual Whisper call
  
  test('VAD correctly identifies speech vs silence', async (done) => {
    const mockSocket = createMockSocket();
    const vad = new VADEngine(mockSocket, 'test');
    await vad.initialize();
    
    mockSocket.on('vad_event', (event) => {
      if (event.type === 'speech_start') done();
    });
    
    // Send audio with clear speech tone
    const speechAudio = generateToneWAV(440, 1000); // 1 second at 440Hz
    await vad.processChunk(speechAudio);
  }, 5000);
});
```

### 19.3 End-to-End Test Checklist

Run these manually before any production deployment:

- [ ] Complete 5-minute mock interview — no crashes
- [ ] Complete 30-minute mock interview — VRAM stays under limit
- [ ] Disconnect Unity mid-session — session saves to MongoDB
- [ ] Reconnect Unity — session can be resumed
- [ ] Draw on notepad — LLaVA analyzes correctly
- [ ] Filler-heavy speech — cleanly transcribed
- [ ] Strong accent speaker — transcribed accurately
- [ ] Very quiet voice — confidence fallback triggered
- [ ] Background noise — VAD does not misfire excessively
- [ ] Phase transitions all fire in correct order
- [ ] Report generated correctly after session ends
- [ ] PDF report downloads without error

---

## 20. DEPLOYMENT & DEVOPS

### 20.1 Service Management (systemd)

```ini
# /etc/systemd/system/vr-interview-backend.service
[Unit]
Description=VR Interview Backend
After=network.target mongod.service ollama.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/vr-interview/backend
ExecStart=/usr/bin/node --max-old-space-size=4096 server.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production
EnvironmentFile=/opt/vr-interview/backend/.env

[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/vr-interview-whisper.service
[Unit]
Description=Whisper STT Server
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/whisper.cpp
ExecStart=/opt/whisper.cpp/server -m models/ggml-medium.bin \
          --host 0.0.0.0 --port 8080 --threads 4
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### 20.2 Startup Order

```
1. MongoDB (mongod)
2. Redis (redis-server)
3. Ollama (with OLLAMA_KV_CACHE_TYPE=q8_0)
4. Whisper server
5. Coqui TTS server
6. Node.js backend
7. Unity VR client (on candidate machine)
```

### 20.3 Monitoring

```bash
# GPU monitoring (run in separate terminal)
watch -n 2 nvidia-smi

# Node.js memory monitoring
node --max-old-space-size=4096 server.js &
watch -n 5 'ps aux | grep node'

# Log tailing
tail -f /opt/vr-interview/logs/combined.log | grep -E '\[CRITICAL\]|\[ERROR\]'

# Session count
mongo vr_interview --eval 'db.interviewsessions.count({status:"active"})'
```

---

## 21. TEAM ROLES & RESPONSIBILITIES

| Role | Responsibilities |
|------|----------------|
| **Unity Engineer** | VR scene, avatar integration, LipSync, audio streaming, notepad/whiteboard system |
| **Node.js Engineer** | WebSocket server, orchestration pipeline, session management, REST API |
| **AI/ML Engineer** | Ollama configuration, KV cache optimization, Whisper setup, prompt engineering |
| **DevOps Engineer** | Hardware setup, GPU drivers, service management, monitoring |
| **QA Engineer** | E2E test execution, latency measurement, accent testing, stress testing |
| **Product Manager** | Admin panel requirements, report design, stakeholder communication |

---

## 22. IMPLEMENTATION TIMELINE

### Sprint Breakdown (2-week sprints)

| Sprint | Focus | Deliverable |
|--------|-------|-------------|
| Sprint 1 | Infrastructure setup, Ollama + Whisper + TTS installed and verified | All AI services running locally, basic API calls working |
| Sprint 2 | Node.js WebSocket server + VAD engine | VAD detecting speech from Unity test client |
| Sprint 3 | Unity basic scene + microphone streaming | Audio flowing from Unity to Node.js in real time |
| Sprint 4 | Full audio pipeline: VAD → Whisper → Ollama → TTS → Unity | Basic conversation working end-to-end |
| Sprint 5 | Session management, KV cache optimization, phase state machine | Complete interview flow (all 6 phases) |
| Sprint 6 | Avatar integration (Ready Player Me + LipSync + animations) | Avatar speaks and reacts naturally |
| Sprint 7 | Notepad + pen system + LLaVA drawing analysis | Candidate can write and avatar analyzes |
| Sprint 8 | Evaluation + report generation + PDF output | Full report produced after each session |
| Sprint 9 | Admin panel (React) + candidate/role configuration | HR can configure interviews via web UI |
| Sprint 10 | QA, latency optimization, bug fixes, stress testing | System ready for user testing |

---

## 23. GLOSSARY

| Term | Definition |
|------|------------|
| **KV Cache** | Key-Value Cache: stores precomputed attention vectors in Ollama, preventing reprocessing of unchanged context |
| **VAD** | Voice Activity Detection: algorithm that identifies when a human is speaking vs silent |
| **STT** | Speech-to-Text: converts audio to written text (implemented by Whisper) |
| **TTS** | Text-to-Speech: converts written text to audio (implemented by Coqui or ElevenLabs) |
| **Silero** | Open-source VAD model by Silero-Models, runs locally via ONNX |
| **Whisper** | OpenAI's open-source STT model, run locally via whisper.cpp |
| **Ollama** | Local LLM inference server that manages model loading and inference |
| **LLaVA** | Large Language and Vision Assistant — multimodal model that can analyze images |
| **llama3.1:8b** | Meta's Llama 3.1 model with 8 billion parameters — the AI interviewer brain |
| **q8_0** | 8-bit quantization of KV cache values — reduces VRAM by 50% with minimal quality loss |
| **Blendshapes** | 3D mesh deformation targets used for facial animation (lip sync, expressions) |
| **OpenXR** | Open standard API for VR/AR devices, used for headset agnostic VR in Unity |
| **PCVR** | PC-powered VR — headset connected to a PC (as opposed to standalone VR) |
| **Salsa LipSync** | Unity asset for real-time lip synchronization of 3D avatars from audio |
| **Ready Player Me** | Service for creating cross-platform 3D avatars, exportable to Unity |
| **Socket.io** | WebSocket library for Node.js with binary data support and reconnection handling |
| **Rolling Summary** | Technique to compress old conversation history into a brief summary to save context |
| **Phase Transition** | When the interview moves from one stage to the next (e.g., Opening → Gathering) |
| **num_ctx** | Ollama parameter defining the maximum context window in tokens |
| **Flash Attention** | GPU memory optimization for transformer attention computation |
| **Texture2D** | Unity data type for 2D images — used as the notepad drawing surface |
| **OVRGrabbable** | Oculus SDK component that makes objects grabbable by VR controllers |
| **Bresenham's Line** | Algorithm for drawing smooth pixel lines between two points |

---

*End of Document*

**Document Version:** 1.0.0  
**Total Sections:** 23  
**Maintained by:** Engineering Lead  
**Review Cycle:** Before each sprint planning session