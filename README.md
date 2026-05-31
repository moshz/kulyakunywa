<div align="center">

<img src="https://img.shields.io/badge/version-1.0.0-orange?style=for-the-badge" alt="Version" />
<img src="https://img.shields.io/badge/status-live-brightgreen?style=for-the-badge" alt="Status" />
<img src="https://img.shields.io/badge/platform-SaaS-blue?style=for-the-badge" alt="Platform" />
<img src="https://img.shields.io/badge/built_with-React%20%2B%20Supabase-purple?style=for-the-badge" alt="Stack" />

# 🍽️ Kulyakunywa

### *"Eat. Drink. Experience Smarter Hospitality."*

**The smart QR-powered platform for restaurants, bars, clubs, hotels & lounges.**

[🌐 Live Demo](https://kulyakunywa.netlify.app/) · [📖 Docs](#-documentation) · [🚀 Features](#-core-features) · [🛠 Tech Stack](#-tech-stack) · [📬 Contact](#-contact)

---

</div>

## 📌 Table of Contents

- [About the Project](#-about-the-project)
- [Live Demo](#-live-demo)
- [Core Features](#-core-features)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Roadmap](#-roadmap)
- [Built For](#-built-for)
- [Contributing](#-contributing)
- [License](#-license)
- [Contact](#-contact)

---

## 🧠 About the Project

**Kulyakunywa** *(from Swahili: "to eat and to drink")* is a modern SaaS platform that digitizes the full hospitality experience — from the moment a customer scans a QR code at a table, to real-time kitchen notifications, loyalty rewards, and actionable business analytics.

Built for the African and global hospitality market, Kulyakunywa solves the core pain points every restaurant, bar, and hotel faces:

| Pain Point | Kulyakunywa Solution |
|---|---|
| 🕐 Long wait times | QR-powered self-ordering at the table |
| ❌ Order mistakes | Digital menu with zero miscommunication |
| 📉 No business data | Advanced analytics & reporting dashboard |
| 👎 Low customer retention | Built-in loyalty & rewards engine |
| 🧾 Manual staff tracking | Automated employee performance metrics |
| 🏢 Multi-location chaos | Unified multi-branch management |

> **Goal:** Reduce waiting time, improve customer experience, and increase operational efficiency — all from one smart platform.

---

## 🌐 Live Demo

🔗 **[https://kulyakunywa.netlify.app/](https://kulyakunywa.netlify.app/)**

> Try the live platform. Explore the dashboard, QR ordering flow, and menu management system in action.

---

## ✨ Core Features

### 🏢 Multi-Branch Management
Manage unlimited locations from a single dashboard with isolated data per branch.
- Branch-specific menus, employees, and reports
- Seamless switching between locations
- Centralized billing and subscription management

### 📱 QR Code Ordering System
The cornerstone of Kulyakunywa. Frictionless ordering in 4 steps:
1. Customer sits → Scans QR code on table/room
2. Digital menu loads instantly — no app download needed
3. Customer places order from their phone
4. Staff notified in real time

**Result:** Faster service. Fewer errors. Happier customers.

### 🍔 Digital Menu Management
- Organize items by categories
- Upload product images
- Set pricing and availability in real time
- Support for modifiers, extras, and combo options

### 🍽️ Table & Room Management
- Manage tables, VIP sections, outdoor seating, and lounge areas
- Hotel room ordering & room service tracking
- Reservation and capacity management
- Room occupancy tracking with QR integration

### 👨‍🍳 Employee Performance Tracking
Data-driven staff management:
- Orders processed per staff member
- Response times and customer interaction logs
- Sales contribution reports
- Productivity dashboards

### 📊 Advanced Analytics & Reports
Know your business deeply:
- Revenue analytics and sales reports
- Peak hour trends
- Best-selling products
- Branch performance comparison
- Customer behavior analytics
- Order statistics

### 🎁 Customer Loyalty & Rewards
Turn one-time visitors into regulars:
- Points-based loyalty system
- Reward redemption at checkout
- Promotional campaign tools
- Repeat customer analytics

### 🔔 Real-Time Order Management
- Instant order notifications to kitchen & floor staff
- Live order status tracking
- Customer-facing order progress view
- Kitchen display compatibility (roadmap)

### 💳 Subscription & SaaS Management
- Tiered subscription packages for merchants
- Business onboarding flow
- Usage tracking and tenant isolation
- Secure payment processing

### 🔒 Security & Permissions
- Role-based access control (RBAC)
- Multi-tenant data isolation
- Secure authentication (Supabase Auth)
- Protected customer data & payment info

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| [React](https://react.dev/) | UI Component Library |
| [TypeScript](https://www.typescriptlang.org/) | Type Safety |
| [Tailwind CSS](https://tailwindcss.com/) | Utility-First Styling |
| [Vite](https://vitejs.dev/) | Build Tool & Dev Server |

### Backend & Infrastructure
| Technology | Purpose |
|---|---|
| [Supabase](https://supabase.com/) | Database, Auth & Realtime |
| Supabase Edge Functions | Serverless Business Logic |
| Supabase Realtime | Live Order Notifications |
| QR Technology | Table & Room Ordering |
| Netlify | Frontend Hosting & Deployment |

### Architecture Highlights
- ✅ Multi-tenant SaaS architecture
- ✅ Real-time database subscriptions
- ✅ Cloud-hosted, scalable infrastructure
- ✅ Row-level security (RLS) per tenant
- ✅ Modular branch and role isolation

---

## 🏗 System Architecture

```
┌──────────────────────────────────────────────────────────┐
│                   Kulyakunywa Platform                   │
├────────────────┬────────────────┬────────────────────────┤
│  Customer App  │  Staff Portal  │  Admin Dashboard       │
│  (QR Scan)     │  (Orders/KDS)  │  (Analytics/Settings)  │
└───────┬────────┴───────┬────────┴────────────┬───────────┘
        │                │                     │
        ▼                ▼                     ▼
┌──────────────────────────────────────────────────────────┐
│                    Supabase Backend                      │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────────┐  │
│  │   Auth   │  │ Realtime │  │   PostgreSQL Database  │  │
│  └──────────┘  └──────────┘  └───────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐    │
│  │              Edge Functions (Business Logic)     │    │
│  └──────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed:

```bash
node >= 18.x
npm >= 9.x
```

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/your-username/kulyakunywa.git

# 2. Navigate into the project
cd kulyakunywa

# 3. Install dependencies
npm install

# 4. Set up environment variables (see below)
cp .env.example .env.local

# 5. Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## 🔐 Environment Variables

Create a `.env.local` file in the root directory and add the following:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> ⚠️ Never commit your `.env.local` file. It is already included in `.gitignore`.

---

## 🗺 Roadmap

The following features are planned for upcoming releases:

- [ ] 🤖 AI-powered menu recommendations
- [ ] 📦 Inventory management system
- [ ] 🖥️ Kitchen Display System (KDS)
- [ ] 🖨️ POS system integrations
- [ ] 📱 Native mobile applications (iOS & Android)
- [ ] 📣 Automated promotional campaigns
- [ ] 🚚 Delivery integrations (third-party couriers)
- [ ] 💬 In-app customer chat support
- [ ] 🌍 Multi-language support

---

## 🏪 Built For

Kulyakunywa is designed for the full hospitality spectrum:

| Business Type | Use Case |
|---|---|
| 🍽️ Restaurants | Table QR ordering, kitchen management |
| 🍻 Bars & Clubs | Fast ordering, tab management |
| 🏨 Hotels | Room service, guest ordering |
| ☕ Cafes & Lounges | Loyalty programs, digital menus |
| 🏖️ Resorts | Multi-area management, VIP sections |

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

```bash
# Fork the repo and create your branch
git checkout -b feature/your-feature-name

# Commit your changes
git commit -m "feat: add your feature"

# Push to your branch
git push origin feature/your-feature-name

# Open a Pull Request
```

Please read our [Contributing Guidelines](CONTRIBUTING.md) and [Code of Conduct](CODE_OF_CONDUCT.md) before submitting.

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for more information.

---

## 📬 Contact

**Kulyakunywa Team**

🌐 Website: [https://kulyakunywa.netlify.app/](https://kulyakunywa.netlify.app/)  
📧 Email: hello@kulyakunywa.com  
🐦 Twitter/X: [@kulyakunywa](https://twitter.com/kulyakunywa)  
💼 LinkedIn: [Kulyakunywa](https://linkedin.com/company/kulyakunywa)

---

<div align="center">

**Made with ❤️ for the hospitality industry**

⭐ If Kulyakunywa helps your business, give us a star on GitHub!

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://kulyakunywa.netlify.app/)

</div>
