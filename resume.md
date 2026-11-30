# Samuel Alderete

salderete29@gmail.com | El Paso, TX
linkedin.com/in/saalderete | github.com/saalderete | saalderete.github.io/SamuelAlderete | nerrixdigital.com

## Education

The University of Texas at El PasoEl Paso, TX

Bachelor of Science in Computer ScienceJan. 2024 – Dec. 2026 (Expected)

## Experience

Founder & DeveloperJan. 2026 – Present

Nerrix DigitalEl Paso, TX

- Built and run KasaPro, a multi-tenant back office for contractors and rental businesses (estimates, jobs, invoices, e-signatures, card payments) in Node.js, Express and MySQL; three businesses use it in production, with about $100K invoiced and rented through Stripe Connect and Square
- Wrote 940 automated tests for KasaPro covering payments, webhooks and signing links, including one that fails the build if any SQL query on a tenant table skips the business filter
- Built Nerrix Hub, a client portal in TypeScript, React, Express and PostgreSQL that collects each client’s leads with the ad that brought them and alerts the owner within seconds, with two-step sign-in for staff and a PostgreSQL job queue with retries
- Design, build and host sites for local businesses, with online booking on KasaPro’s API (live availability, idempotent bookings) and Meta conversion tracking from browser and server, de-duplicated
- Built the studio’s site in React, Vite and Express, with an AI assistant on Claude that fails over to OpenAI and quotes every price and term, and a booking calendar with no double booking

Software Engineering InternMay 2025 – Sep. 2025

BW Fusion (Agronomy 365)Remote

- Built an in-house end-to-end testing platform with Playwright for Agronomy 365, BW Fusion’s crop analytics software for growers, replacing a paid EndTest.io subscription and saving thousands of dollars a year
- Set up 24/7 monitoring that runs the test suites against Agronomy 365’s critical workflows and alerts on failure
- Built an AI invoice-processing system with LLM APIs that reads and extracts data from 100+ invoices a day
- Shipped role-based authentication and automated email notifications in React, Express and PostgreSQL

ForemanJan. 2023 – Present

Kasa Roofing & ConstructionEl Paso, TX

- Run daily operations for a crew of 5 across about 100 projects a year: scheduling, materials and subcontractors
- Own customer communication and execution from first estimate to final walkthrough on $5K–$20K jobs

## Projects

Luv – Voice Assistant for macOS | Swift, SwiftUI, Speech, EventKit, Claude & OpenAI APIs, SQLite  ·  Nov. 2026

- Building a menu-bar voice assistant with an on-device “Hey Luv” wake word, live transcription and spoken replies
- Gave it 50 tools in English and Spanish: web search, calendar, Mail, files, the screen, and KasaPro’s records
- Routed every text, email, call and KasaPro change through one approval step that the model can’t reach
- Added a meeting mode that taps a call’s audio with Core Audio, transcribes both sides live and suggests answers

Loan Approval ML | Python, scikit-learn, FastAPI, Streamlit, Docker, GitHub Actions  ·  Oct. 2026

- Built an explainable mortgage-decision model on 483,685 Texas HMDA applications, reaching 0.857 ROC-AUC
- Calibrated the model so its stated probabilities match real outcomes, on checksum-verified data with fixed splits that keep test data out of training
- Audited denial rates by race, sex and age, and shipped a FastAPI service, Streamlit dashboard and 95 tests

TestHarvest | TypeScript, React, Express, PostgreSQL, Playwright, Docker  ·  Oct. 2026

- Built a self-hosted browser-testing service with no-code tests and scheduled runs, on a PostgreSQL job queue with worker leases, crash recovery and exactly-once scheduling

## Technical Skills

**Languages**: TypeScript, JavaScript, Python, SQL, Swift, Kotlin, Java, C/C++, HTML/CSS
**Frameworks**: React, Node.js, Express, FastAPI, Streamlit, Tailwind, SwiftUI, Jetpack Compose, scikit-learn, pandas
**Databases**: PostgreSQL, MySQL, SQLite
**Developer Tools**: Git, GitHub Actions, Docker, Playwright, Render, Aiven, Cloudflare, VS Code
**APIs**: Stripe Connect, Square, Anthropic API, OpenAI API, Meta Conversions API
**Spoken Languages**: English, Spanish (fully bilingual)
