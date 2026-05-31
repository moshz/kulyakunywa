import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import { Button } from "@/components/ui/button";
import { 
  Coffee, QrCode, Sparkles, BellRing, BarChart3, 
  Users, ArrowRight, Check, Smartphone, ChefHat, 
  LayoutGrid, Zap, Shield, Clock, Star, Menu, X,
  TrendingUp, AlertTriangle, Package, DollarSign
} from "lucide-react";

export default function LandingPage() {
  const navigate = useNavigate();
  const { currentUser, isAuthLoading } = useTenant();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Redirect authenticated users to dashboard
  useEffect(() => {
    if (!isAuthLoading && currentUser) {
      navigate("/app", { replace: true });
    }
  }, [currentUser, isAuthLoading, navigate]);

  // Show loading state while checking authentication
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  // Don't render landing page if user is authenticated (will redirect)
  if (currentUser) {
    return null;
  }

  const features = [
    { 
      icon: QrCode, 
      title: "QR Table Ordering", 
      desc: "Customers scan and order instantly. No app downloads, no waiting for staff." 
    },
    { 
      icon: LayoutGrid, 
      title: "Live Floor Management", 
      desc: "Real-time table status across zones. See everything at a glance." 
    },
    { 
      icon: ChefHat, 
      title: "Kitchen Display System", 
      desc: "Orders flow seamlessly from customer to kitchen. Never miss an order." 
    },
    { 
      icon: BellRing, 
      title: "Service Requests", 
      desc: "One-tap service calls. Water refills, bill requests, waiter assistance." 
    },
    { 
      icon: BarChart3, 
      title: "Smart Analytics", 
      desc: "Track sales, popular items, and peak hours with beautiful dashboards." 
    },
    { 
      icon: Users, 
      title: "Staff Management", 
      desc: "Role-based access, shift tracking, and performance insights." 
    },
  ];

  const benefits = [
    {
      icon: TrendingUp,
      title: "Increase Revenue",
      desc: "Faster service means more table turns per night. Customers order the moment they sit — no waiting for a waiter to come around."
    },
    {
      icon: Shield,
      title: "Stop Revenue Leakage",
      desc: "Every order is logged digitally. No missed orders, no billing mistakes, no under-charging. Your money stays where it belongs."
    },
    {
      icon: Clock,
      title: "Serve More, Stress Less",
      desc: "Cut order-to-kitchen time by up to 70%. Staff stop running back and forth and focus on delivering great experiences."
    }
  ];

  const painPoints = [
    {
      question: "Do your waiters sometimes miss or forget an order?",
      answer: "Every order goes straight to the kitchen display the moment a customer places it — zero human error."
    },
    {
      question: "Do customers complain about waiting too long?",
      answer: "Customers order themselves from the table. Your staff deliver, not take orders — service feels instant."
    },
    {
      question: "Do you struggle to track stock and know what's running low?",
      answer: "Real-time inventory updates with every order. Know exactly what's left before you run out."
    },
    {
      question: "Are billing mistakes costing you money or customer trust?",
      answer: "Bills are calculated automatically from live orders. No manual tallying, no discrepancies."
    }
  ];

  const demoSteps = [
    { step: "01", title: "Customer scans QR", desc: "No app download. Opens instantly in their phone browser." },
    { step: "02", title: "Order placed in seconds", desc: "Customer browses menu and places order directly from the table." },
    { step: "03", title: "Kitchen notified instantly", desc: "Order appears on the kitchen display the moment it's placed." },
    { step: "04", title: "Waiter gets alert", desc: "Staff are notified to deliver — no shouting, no paper slips." },
    { step: "05", title: "Bill updates automatically", desc: "Tab grows in real-time. Checkout is one tap." },
    { step: "06", title: "Manager sees everything", desc: "Live analytics: revenue, top items, peak hours, staff performance." },
  ];

  const testimonials = [
    {
      name: "Sarah Nakato",
      role: "Owner, Café Javas Kampala",
      content: "Kulyakunywa transformed our service speed. Customers love the QR ordering, and our staff can focus on quality.",
      rating: 5
    },
    {
      name: "David Mukasa",
      role: "Manager, The Terrace Lounge",
      content: "The analytics help us understand our customers better. We've increased revenue by 30% since switching.",
      rating: 5
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-6 w-6 sm:h-7 sm:w-7 md:h-8 md:w-8 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Coffee className="h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 text-emerald-600" />
            </div>
            <span className="font-semibold text-xs sm:text-sm md:text-base text-gray-900">Kulyakunywa</span>
          </div>
          
          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-8 text-xs sm:text-sm text-gray-600">
            <a href="#features" className="hover:text-gray-900 transition-colors">Features</a>
            <a href="#benefits" className="hover:text-gray-900 transition-colors">Benefits</a>
            <a href="#pricing" className="hover:text-gray-900 transition-colors">Pricing</a>
          </nav>
          
          {/* Desktop CTA Buttons */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3">
            <Link 
              to="/demo" 
              className="inline-flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 xl:px-4 py-1.5 lg:py-2 text-[10px] sm:text-xs lg:text-sm font-semibold text-orange-600 bg-orange-50/50 hover:bg-orange-50 border border-orange-200 hover:border-emerald-300 rounded-full shadow-sm hover:shadow transition-all duration-300"
            >
              <span>Try Demo</span>
            </Link>
            <Link to="/login">
              <Button variant="ghost" size="sm" className="text-[10px] sm:text-xs lg:text-sm text-gray-600 hover:text-gray-900 px-2 lg:px-3">
                Sign In
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button size="sm" className="text-[10px] sm:text-xs lg:text-sm bg-emerald-600 hover:bg-emerald-700 shadow-lg hover:shadow-xl transition-all duration-200 font-semibold px-2 lg:px-3">
                Start Free Trial
              </Button>
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button 
            className="md:hidden p-1.5 sm:p-2 text-gray-600 hover:text-gray-900"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5 sm:h-6 sm:w-6" /> : <Menu className="h-5 w-5 sm:h-6 sm:w-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 bg-white">
            <nav className="px-3 sm:px-4 py-3 sm:py-4 space-y-2 sm:space-y-3">
              <a 
                href="#features" 
                className="block py-2 text-xs sm:text-sm text-gray-600 hover:text-gray-900"
                onClick={() => setMobileMenuOpen(false)}
              >
                Features
              </a>
              <a 
                href="#benefits" 
                className="block py-2 text-xs sm:text-sm text-gray-600 hover:text-gray-900"
                onClick={() => setMobileMenuOpen(false)}
              >
                Benefits
              </a>
              <a 
                href="#pricing" 
                className="block py-2 text-xs sm:text-sm text-gray-600 hover:text-gray-900"
                onClick={() => setMobileMenuOpen(false)}
              >
                Pricing
              </a>
              <div className="pt-3 border-t border-gray-100 space-y-2">
                <Link to="/demo" className="block">
                  <Button variant="outline" className="w-full text-orange-600 border-orange-200 text-xs sm:text-sm">
                    Try Demo
                  </Button>
                </Link>
                <Link to="/login" className="block">
                  <Button variant="ghost" className="w-full text-xs sm:text-sm">Sign In</Button>
                </Link>
                <Link to="/dashboard" className="block">
                  <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-sm">
                    Start Free Trial
                  </Button>
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/50 to-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 pt-8 sm:pt-12 md:pt-16 lg:pt-20 pb-10 sm:pb-16 md:pb-20 lg:pb-24 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-full border border-emerald-200 bg-emerald-50 text-[10px] sm:text-xs md:text-sm text-emerald-700 mb-4 sm:mb-6 md:mb-8">
            <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4" />
            <span className="font-medium">Trusted by 500+ businesses across Uganda</span>
          </div>
          
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl 2xl:text-7xl font-bold tracking-tight text-gray-900 leading-tight px-2 sm:px-4">
            Serve more customers.
            <br />
            <span className="bg-gradient-to-r from-emerald-600 to-emerald-500 bg-clip-text text-transparent">
              Earn more. Stress less.
            </span>
          </h1>
          
          <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-600 mt-4 sm:mt-6 md:mt-8 max-w-3xl mx-auto leading-relaxed px-2 sm:px-4">
            Kulyakunywa is a business operations platform built for Ugandan businesses. 
            QR ordering, live service point management, and real-time analytics — everything you need to stop losing money and start growing.
          </p>

          {/* Outcome Stats */}
          <div className="flex flex-wrap justify-center gap-3 sm:gap-4 md:gap-6 lg:gap-8 mt-6 sm:mt-8 mb-6 sm:mb-8 px-2 sm:px-4">
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600">70%</div>
              <div className="text-[10px] sm:text-xs md:text-sm text-gray-500 mt-0.5">Faster order-to-kitchen</div>
            </div>
            <div className="w-px bg-gray-200 hidden sm:block"></div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600">30%</div>
              <div className="text-[10px] sm:text-xs md:text-sm text-gray-500 mt-0.5">Average revenue increase</div>
            </div>
            <div className="w-px bg-gray-200 hidden sm:block"></div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600">0</div>
              <div className="text-[10px] sm:text-xs md:text-sm text-gray-500 mt-0.5">Missed or lost orders</div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 md:gap-4 mt-6 sm:mt-8 md:mt-10 px-2 sm:px-4">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 px-4 sm:px-6 md:px-8 lg:px-10 py-2.5 sm:py-3 md:py-4 lg:py-5 text-xs sm:text-sm md:text-base lg:text-lg font-bold shadow-2xl hover:shadow-emerald-500/25 transition-all duration-300 transform hover:scale-105 border-2 border-emerald-600 hover:border-emerald-500 relative overflow-hidden group">
                <span className="relative z-10">Start Free Trial Without Credit Card</span>
                <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 ml-1 sm:ml-2 md:ml-3 relative z-10" />
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Button>
            </Link>
            <Link to="/demo" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto px-4 sm:px-6 md:px-8 py-2.5 sm:py-3 md:py-4 lg:py-5 text-xs sm:text-sm md:text-base lg:text-lg border-2 border-gray-300 hover:border-emerald-500 hover:text-emerald-600 transition-all duration-300 font-semibold shadow-lg hover:shadow-xl">
                <Smartphone className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2" />
                Watch Live Demo
              </Button>
            </Link>
          </div>
          
          {/* Trust indicators */}
          <div className="flex flex-col items-center mt-4 sm:mt-6 md:mt-8 text-[10px] sm:text-xs md:text-sm text-gray-600 px-2 sm:px-4">
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 sm:gap-x-2 gap-y-1 mb-2">
              <div className="flex items-center gap-0.5 sm:gap-1">
                <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4 text-emerald-600" />
                <span>7-day free trial</span>
              </div>
              <span className="text-gray-400 hidden sm:inline">•</span>
              <div className="flex items-center gap-0.5 sm:gap-1">
                <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4 text-emerald-600" />
                <span>No setup fees</span>
              </div>
              <span className="text-gray-400 hidden sm:inline">•</span>
              <div className="flex items-center gap-0.5 sm:gap-1">
                <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4 text-emerald-600" />
                <span>Cancel anytime</span>
              </div>
              <span className="text-gray-400 hidden sm:inline">•</span>
              <div className="flex items-center gap-0.5 sm:gap-1">
                <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4 text-emerald-600" />
                <span>Works offline</span>
              </div>
            </div>
            <p className="text-[10px] sm:text-xs text-gray-500">Join 500+ businesses already using Kulyakunywa</p>
          </div>

          {/* Dashboard Preview - Responsive Layout */}
          <div className="mt-8 sm:mt-12 md:mt-16 lg:mt-20 max-w-7xl mx-auto px-0 sm:px-2 md:px-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
              
              {/* Desktop Admin Dashboard - Responsive for all screen sizes */}
              <div className="col-span-1 md:col-span-1 lg:col-span-8 rounded-xl lg:rounded-2xl border border-slate-200 bg-[#f8fafc] shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden mx-2 sm:mx-4 md:mx-0">
                {/* Browser Header Bar */}
                <div className="h-8 sm:h-10 md:h-12 bg-white border-b border-slate-200 flex items-center justify-between px-2 sm:px-4 md:px-6">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <div className="flex gap-0.5 sm:gap-1 md:gap-1.5">
                      <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 md:h-3 md:w-3 rounded-full bg-slate-200"></div>
                      <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 md:h-3 md:w-3 rounded-full bg-slate-200"></div>
                      <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 md:h-3 md:w-3 rounded-full bg-slate-200"></div>
                    </div>
                    <div className="ml-1 sm:ml-2 md:ml-4 text-[8px] sm:text-[10px] md:text-xs text-slate-400 font-medium bg-slate-50 px-1.5 sm:px-2 md:px-3 py-0.5 sm:py-1 rounded-md">
                      kulyakunywa.com/admin
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 sm:gap-4 text-[10px] sm:text-xs font-medium text-slate-600">
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span className="text-slate-500 text-[9px] sm:text-[11px]">Live</span>
                    </div>
                  </div>
                </div>

                <div className="p-2 sm:p-4 md:p-6">
                  <div className="mb-2 sm:mb-4 md:mb-6">
                    <h1 className="text-sm sm:text-lg md:text-xl font-bold text-slate-900">Live Orders</h1>
                    <p className="text-[8px] sm:text-[10px] md:text-xs text-slate-400 mt-0.5">Real-time order management</p>
                  </div>

                  {/* Zone Filter - Responsive */}
                  <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 mb-2 sm:mb-4 md:mb-6 overflow-x-auto pb-1 text-[8px] sm:text-[10px] md:text-xs">
                    <span className="text-slate-400 font-medium mr-1 sm:mr-2 text-[8px] sm:text-[10px] md:text-xs">Zone:</span>
                    <button className="bg-[#0f766e] text-white px-1.5 sm:px-2 md:px-3 py-0.5 sm:py-1 rounded-full font-medium whitespace-nowrap">
                      All <span className="text-[7px] sm:text-[9px] md:text-[10px] opacity-80">18</span>
                    </button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-1.5 sm:px-2 md:px-3 py-0.5 sm:py-1 rounded-full hover:bg-slate-50 whitespace-nowrap">
                      Indoor <span className="text-slate-400 text-[7px] sm:text-[9px] md:text-[10px]">0</span>
                    </button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-1.5 sm:px-2 md:px-3 py-0.5 sm:py-1 rounded-full hover:bg-slate-50 whitespace-nowrap">
                      Bar <span className="text-slate-400 text-[7px] sm:text-[9px] md:text-[10px]">0</span>
                    </button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-1.5 sm:px-2 md:px-3 py-0.5 sm:py-1 rounded-full hover:bg-slate-50 whitespace-nowrap">
                      Outdoor <span className="text-slate-400 text-[7px] sm:text-[9px] md:text-[10px]">0</span>
                    </button>
                  </div>

                  {/* Kanban Columns - Responsive Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3 md:gap-4">
                    
                    {/* New Column */}
                    <div className="space-y-1.5 sm:space-y-2 md:space-y-3">
                      <div className="flex justify-between items-center bg-white border border-emerald-100 rounded-lg sm:rounded-xl px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 text-[10px] sm:text-xs font-semibold text-emerald-800 shadow-sm">
                        <div className="flex items-center gap-0.5 sm:gap-1 md:gap-1.5">📥 <span>New</span></div>
                        <span className="bg-emerald-50 text-emerald-700 px-1 sm:px-1.5 md:px-2 py-0.5 rounded-full text-[8px] sm:text-[9px] md:text-[10px]">0</span>
                      </div>
                      <div className="border border-dashed border-slate-200 rounded-lg sm:rounded-xl p-2 sm:p-4 md:p-8 text-center text-[10px] sm:text-xs text-slate-400 bg-slate-50/50">
                        No orders
                      </div>
                    </div>

                    {/* Preparing Column */}
                    <div className="space-y-1.5 sm:space-y-2 md:space-y-3">
                      <div className="flex justify-between items-center bg-white border border-amber-100 rounded-lg sm:rounded-xl px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 text-[10px] sm:text-xs font-semibold text-amber-800 shadow-sm">
                        <div className="flex items-center gap-0.5 sm:gap-1 md:gap-1.5">🍳 <span>Preparing</span></div>
                        <span className="bg-amber-50 text-amber-700 px-1 sm:px-1.5 md:px-2 py-0.5 rounded-full text-[8px] sm:text-[9px] md:text-[10px]">0</span>
                      </div>
                      <div className="border border-dashed border-slate-200 rounded-lg sm:rounded-xl p-2 sm:p-4 md:p-8 text-center text-[10px] sm:text-xs text-slate-400 bg-slate-50/50">
                        No orders
                      </div>
                    </div>

                    {/* Served Column */}
                    <div className="space-y-1.5 sm:space-y-2 md:space-y-3 sm:col-span-2 md:col-span-1">
                      <div className="flex justify-between items-center bg-white border border-slate-200 rounded-lg sm:rounded-xl px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 text-[10px] sm:text-xs font-semibold text-slate-700 shadow-sm mb-1.5 sm:mb-2 md:mb-3">
                        <div className="flex items-center gap-0.5 sm:gap-1 md:gap-1.5">✅ <span>Served</span></div>
                        <span className="bg-slate-100 text-slate-600 px-1 sm:px-1.5 md:px-2 py-0.5 rounded-full text-[8px] sm:text-[9px] md:text-[10px]">17</span>
                      </div>
                      
                      <div className="h-auto sm:h-[200px] md:h-[280px] lg:h-[340px] overflow-y-auto space-y-1 sm:space-y-1.5 md:space-y-2 pr-1">
                        {[
                          { table: "T2", time: "02:24 PM", items: "2 items", price: "USh 3,000" },
                          { table: "T2", time: "01:30 PM", items: "1 item", price: "USh 10,000" },
                          { table: "T1", time: "08:40 PM", items: "1 item", price: "USh 5,000" },
                          { table: "T2", time: "05:32 PM", items: "1 item", price: "USh 10,000" }
                        ].map((ticket, i) => (
                          <div key={i} className="bg-white border border-slate-100 rounded-lg p-1.5 sm:p-2 md:p-3 shadow-sm flex items-center justify-between hover:border-slate-300">
                            <div>
                              <div className="text-[10px] sm:text-xs font-bold text-slate-800">{ticket.table}</div>
                              <div className="text-[8px] sm:text-[9px] md:text-[10px] text-slate-400 font-medium mt-0.5">⏱ {ticket.time}</div>
                            </div>
                            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
                              <span className="text-[9px] sm:text-[10px] md:text-xs font-bold text-slate-800">{ticket.price}</span>
                              <div className="flex gap-0.5 sm:gap-1">
                                <button className="p-0.5 sm:p-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[9px] sm:text-[10px]">🔄</button>
                                <button className="p-0.5 sm:p-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[9px] sm:text-[10px]">💵</button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                </div>
              </div>

              {/* Mobile Customer View - Responsive Phone Mockup */}
              <div className="col-span-1 md:col-span-1 lg:col-span-4 max-w-xs sm:max-w-sm mx-auto w-full bg-white rounded-[24px] sm:rounded-[32px] md:rounded-[40px] p-2 sm:p-2.5 md:p-3.5 shadow-[0_15px_40px_rgba(0,0,0,0.1)] sm:shadow-[0_25px_60px_rgba(0,0,0,0.12)] border-[6px] sm:border-[8px] md:border-[10px] border-slate-900 relative overflow-hidden">
                
                {/* App Top Bar */}
                <div className="flex justify-between items-center px-1.5 sm:px-2 md:px-3 pt-1 sm:pt-1.5 md:pt-2 pb-1.5 sm:pb-2 md:pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
                    <div className="h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center text-[10px] sm:text-xs md:text-sm font-bold">🍻</div>
                    <div>
                      <h4 className="text-[9px] sm:text-[10px] md:text-[11px] font-bold text-slate-900 leading-tight">Simba</h4>
                      <p className="text-[8px] sm:text-[9px] md:text-[10px] text-slate-400 font-medium">Table 1</p>
                    </div>
                  </div>
                  <button className="text-[9px] sm:text-[10px] md:text-xs font-semibold text-slate-500 flex items-center gap-0.5 sm:gap-1">← Back</button>
                </div>

                <div className="p-1.5 sm:p-2 md:p-3 h-[350px] sm:h-[450px] md:h-[520px] overflow-y-auto pb-32 sm:pb-40 md:pb-44 hide-scrollbar">
                  {/* Tab Summary Card */}
                  <div className="bg-[#f0fdf4] border border-[#dcfce7] rounded-lg sm:rounded-xl md:rounded-2xl p-2 sm:p-3 md:p-4 text-center relative mb-2 sm:mb-3 md:mb-4">
                    <div className="absolute top-1.5 sm:top-2 md:top-3 right-2 sm:right-3 md:right-4 text-sm sm:text-base md:text-xl">🍺</div>
                    <p className="text-[9px] sm:text-[10px] md:text-[11px] font-bold text-emerald-800 tracking-wider uppercase flex items-center justify-center gap-0.5 sm:gap-1 md:gap-1.5">
                      YOUR TAB <span className="text-slate-300">·</span> <span className="h-1 w-1 sm:h-1.5 sm:w-1.5 md:h-1.5 md:w-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                    </p>
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#14532d] my-0.5 sm:my-1">UGX 5,000</h2>
                    <p className="text-[9px] sm:text-[10px] md:text-[11px] text-emerald-700/80 font-medium">1 item · opened 01:35 PM</p>
                    
                    {/* Quick Action Buttons */}
                    <div className="grid grid-cols-4 gap-0.5 sm:gap-1 md:gap-1.5 mt-2 sm:mt-3 md:mt-4">
                      {[
                        { emoji: "🔔", label: "Call waiter" },
                        { emoji: "💧", label: "Water" },
                        { emoji: "🟪", label: "Split bill" },
                        { emoji: "💵", label: "Get bill" }
                      ].map((action, i) => (
                        <button key={i} className="bg-white border border-slate-100 rounded-md sm:rounded-lg md:rounded-xl p-1 sm:p-1.5 md:p-2 flex flex-col items-center justify-center text-center shadow-xs">
                          <span className="text-[10px] sm:text-xs md:text-sm mb-0.5">{action.emoji}</span>
                          <span className="text-[7px] sm:text-[8px] md:text-[9px] font-bold text-slate-600 leading-tight">{action.label}</span>
                        </button>
                      ))}
                    </div>

                    <button className="w-full text-center mt-1.5 sm:mt-2 md:mt-3 pt-1.5 sm:pt-2 md:pt-3 border-t border-emerald-100 text-[8px] sm:text-[9px] md:text-[10px] text-emerald-700 font-medium flex items-center justify-center gap-0.5 sm:gap-1 md:gap-1.5">
                      <span>⇆</span> Move to another table
                    </button>
                  </div>

                  {/* Search Bar */}
                  <div className="relative mb-2 sm:mb-3 md:mb-4">
                    <span className="absolute left-1.5 sm:left-2 md:left-3 top-1.5 sm:top-2 text-slate-400 text-[10px] sm:text-xs">🔍</span>
                    <input 
                      type="text" 
                      placeholder="Search drinks..." 
                      className="w-full pl-6 sm:pl-7 md:pl-8 pr-2 sm:pr-3 md:pr-4 py-1 sm:py-1.5 bg-slate-50 border border-slate-200 rounded-md sm:rounded-lg md:rounded-xl text-[10px] sm:text-[11px] md:text-xs outline-none placeholder-slate-400" 
                    />
                  </div>

                  {/* Category Tabs */}
                  <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-3 md:mb-4 overflow-x-auto pb-1 text-[9px] sm:text-[10px] md:text-xs font-semibold">
                    <button className="bg-[#15803d] text-white px-2 sm:px-3 md:px-4 py-0.5 sm:py-1 md:py-1.5 rounded-md sm:rounded-lg whitespace-nowrap">All</button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-2 sm:px-2.5 md:px-3 py-0.5 sm:py-1 md:py-1.5 rounded-md sm:rounded-lg whitespace-nowrap">Cocktails</button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-2 sm:px-2.5 md:px-3 py-0.5 sm:py-1 md:py-1.5 rounded-md sm:rounded-lg whitespace-nowrap">Beer</button>
                    <button className="bg-white border border-slate-200 text-slate-600 px-2 sm:px-2.5 md:px-3 py-0.5 sm:py-1 md:py-1.5 rounded-md sm:rounded-lg whitespace-nowrap">Spirits</button>
                  </div>

                  {/* Menu Items */}
                  <div className="space-y-1 sm:space-y-1.5 md:space-y-2">
                    {[
                      { emoji: "🍹", name: "Eagle Lager", brand: "Eagle", price: "UGX 10,000", popular: true },
                      { emoji: "🍾", name: "Nile", brand: "Local Beer", price: "UGX 5,000", popular: false }
                    ].map((item, i) => (
                      <div key={i} className="border border-slate-100 rounded-md sm:rounded-lg md:rounded-xl p-1.5 sm:p-2 md:p-3 bg-white flex justify-between items-center shadow-xs">
                        <div className="flex gap-1.5 sm:gap-2 items-center">
                          <div className="text-sm sm:text-base md:text-xl p-0.5 sm:p-1 bg-slate-50 rounded-md sm:rounded-lg">{item.emoji}</div>
                          <div>
                            <div className="flex items-center gap-0.5 sm:gap-1">
                              <span className="text-[10px] sm:text-[11px] md:text-xs font-bold text-slate-800">{item.name}</span>
                              {item.popular && (
                                <span className="text-[6px] sm:text-[7px] md:text-[8px] bg-orange-100 text-orange-700 px-0.5 sm:px-1 py-0.1 sm:py-0.2 rounded font-bold uppercase">Popular</span>
                              )}
                            </div>
                            <span className="text-[8px] sm:text-[9px] md:text-[10px] text-slate-400 block">{item.brand}</span>
                            <span className="text-[10px] sm:text-[11px] md:text-xs font-bold text-emerald-600 mt-0.5 block">{item.price}</span>
                          </div>
                        </div>
                        <button className="h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7 rounded-full bg-[#15803d]/10 hover:bg-[#15803d] text-[#15803d] hover:text-white flex items-center justify-center font-bold text-xs sm:text-sm transition-colors">+</button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sticky Checkout Bottom Sheet */}
                <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100 p-2 sm:p-3 md:p-4 shadow-[0_-8px_20px_rgba(0,0,0,0.05)] sm:shadow-[0_-10px_25px_rgba(0,0,0,0.05)] rounded-t-xl sm:rounded-t-2xl md:rounded-t-3xl">
                  <div className="flex justify-between items-start mb-1.5 sm:mb-2 md:mb-3 text-[10px] sm:text-xs">
                    <div>
                      <div className="font-bold text-slate-800 text-[10px] sm:text-[11px] md:text-xs">1 item · UGX 5,000</div>
                      <div className="text-[8px] sm:text-[9px] md:text-[10px] text-slate-400 font-medium">Table 1</div>
                    </div>
                    <button className="text-slate-400 hover:text-slate-600 font-semibold border border-slate-200 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[9px] sm:text-[10px] md:text-[11px]">Clear</button>
                  </div>

                  <div className="bg-slate-50 rounded-md sm:rounded-lg md:rounded-xl p-1.5 sm:p-2 flex justify-between items-center text-[10px] sm:text-xs mb-1.5 sm:mb-2 md:mb-3 font-medium">
                    <span className="text-slate-700 font-semibold text-[9px] sm:text-[10px] md:text-xs">Nile</span>
                    <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
                      <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2.5 bg-white border border-slate-200 px-1 sm:px-1.5 md:px-2 py-0.5 rounded-md">
                        <button className="text-slate-400 hover:text-slate-700 font-bold text-[10px] sm:text-xs">-</button>
                        <span className="text-slate-800 font-bold text-[9px] sm:text-[10px] md:text-[11px]">1</span>
                        <button className="text-slate-400 hover:text-slate-700 font-bold text-[10px] sm:text-xs">+</button>
                      </div>
                      <span className="text-slate-700 font-bold text-[9px] sm:text-[10px] md:text-xs">UGX 5,000</span>
                    </div>
                  </div>

                  <button className="w-full bg-[#15803d] hover:bg-[#166534] text-white py-2 sm:py-2.5 md:py-3 rounded-md sm:rounded-lg md:rounded-xl font-bold text-[10px] sm:text-[11px] md:text-xs flex items-center justify-center gap-1 sm:gap-1.5 shadow-md transition-colors">
                    <span>📋</span> Place order · UGX 5,000
                  </button>
                </div>

              </div>

            </div>
          </div>
        </div>
      </section>

      {/* Pain Points Section */}
      <section className="py-10 sm:py-14 md:py-16 lg:py-20 bg-gray-950">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-6 sm:mb-8 md:mb-10 lg:mb-14">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] sm:text-xs md:text-sm font-medium mb-3 sm:mb-4">
              <AlertTriangle className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5" />
              <span>Sound familiar?</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              Every day without Kulyakunywa<br className="hidden sm:block" /> is money left on the table
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-gray-400 max-w-2xl mx-auto px-2 sm:px-4">
              These are the problems we hear from restaurant owners across Uganda every week.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-6">
            {painPoints.map((item, index) => (
              <div key={index} className="rounded-xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-4 sm:p-6 md:p-8 hover:border-emerald-800 transition-colors duration-300">
                <div className="flex gap-2 sm:gap-3 items-start mb-2 sm:mb-3 md:mb-4">
                  <div className="h-5 w-5 sm:h-6 sm:w-6 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <X className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-red-400" />
                  </div>
                  <p className="text-xs sm:text-sm md:text-base font-semibold text-gray-200">{item.question}</p>
                </div>
                <div className="flex gap-2 sm:gap-3 items-start ml-7 sm:ml-9">
                  <div className="h-4 w-4 sm:h-5 sm:w-5 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-emerald-400" />
                  </div>
                  <p className="text-[11px] sm:text-xs md:text-sm text-gray-400 leading-relaxed">{item.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works / Demo Flow Section */}
      <section className="py-10 sm:py-14 md:py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              From scan to payment in minutes
            </h2>
            <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-600 max-w-2xl mx-auto px-2 sm:px-4">
              Watch how a single customer order flows through your entire operation — automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-6">
            {demoSteps.map((step, index) => (
              <div key={index} className="relative p-4 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl border border-gray-100 bg-gray-50 hover:border-emerald-200 hover:bg-emerald-50/30 transition-all duration-300 group">
                <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3 md:mb-4">
                  <span className="text-2xl sm:text-3xl md:text-4xl font-black text-emerald-100 group-hover:text-emerald-200 transition-colors select-none">{step.step}</span>
                  <div className="h-px flex-1 bg-gray-200 group-hover:bg-emerald-200 transition-colors"></div>
                </div>
                <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-900 mb-1.5 sm:mb-2">{step.title}</h3>
                <p className="text-[11px] sm:text-xs md:text-sm md:text-base text-gray-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-6 sm:mt-8 md:mt-10 lg:mt-12">
            <Link to="/demo">
              <Button size="lg" variant="outline" className="px-4 sm:px-6 md:px-8 py-2.5 sm:py-3 md:py-4 text-xs sm:text-sm md:text-base font-semibold border-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50 transition-all duration-300">
                <Smartphone className="h-4 w-4 sm:h-5 sm:w-5 mr-1 sm:mr-2" />
                See the full demo live
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-10 sm:py-14 md:py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              Everything you need to run your business
            </h2>
            <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-600 max-w-3xl mx-auto px-2 sm:px-4">
              From order management to analytics, kulyakunywa provides all the tools 
              you need to deliver exceptional dining experiences.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
            {features.map((feature, index) => (
              <div key={index} className="p-4 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl border border-gray-200 bg-white hover:shadow-lg transition-all duration-300 hover:border-emerald-200">
                <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 rounded-lg sm:rounded-xl bg-emerald-100 flex items-center justify-center mb-3 sm:mb-4 md:mb-6">
                  <feature.icon className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-emerald-600" />
                </div>
                <h3 className="text-sm sm:text-base md:text-lg lg:text-xl font-semibold text-gray-900 mb-1.5 sm:mb-2 md:mb-3">{feature.title}</h3>
                <p className="text-[11px] sm:text-xs md:text-sm sm:text-base text-gray-600 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section id="benefits" className="py-10 sm:py-14 md:py-16 lg:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              Real business outcomes, not just software
            </h2>
            <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-600 px-2 sm:px-4">
              Join hundreds of successful businesses across Uganda
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8 mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            {benefits.map((benefit, index) => (
              <div key={index} className="text-center">
                <div className="h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 lg:h-16 lg:w-16 rounded-xl sm:rounded-2xl bg-emerald-100 flex items-center justify-center mx-auto mb-3 sm:mb-4 md:mb-6">
                  <benefit.icon className="h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7 lg:h-8 lg:w-8 text-emerald-600" />
                </div>
                <h3 className="text-sm sm:text-base md:text-lg lg:text-xl font-semibold text-gray-900 mb-1.5 sm:mb-2 md:mb-3">{benefit.title}</h3>
                <p className="text-[11px] sm:text-xs md:text-sm sm:text-base text-gray-600 leading-relaxed px-2 sm:px-4">{benefit.desc}</p>
              </div>
            ))}
          </div>

          {/* Trust builders strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            {[
              { icon: Zap, label: "Fast & responsive UI" },
              { icon: Shield, label: "Works offline too" },
              { icon: Clock, label: "Setup in under 5 min" },
              { icon: Users, label: "Easy for any staff" },
            ].map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5 sm:gap-2 p-2 sm:p-3 md:p-4 rounded-lg sm:rounded-xl bg-white border border-gray-100 text-center">
                <item.icon className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                <span className="text-[10px] sm:text-xs md:text-sm font-medium text-gray-700">{item.label}</span>
              </div>
            ))}
          </div>

          {/* Testimonials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
            {testimonials.map((testimonial, index) => (
              <div key={index} className="p-4 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl bg-white border border-gray-200">
                <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-3 md:mb-4">
                  {Array.from({ length: testimonial.rating }, (_, i) => (
                    <Star key={i} className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className="text-[11px] sm:text-xs md:text-sm sm:text-base text-gray-700 mb-3 sm:mb-4 md:mb-6 leading-relaxed">"{testimonial.content}"</p>
                <div>
                  <div className="text-xs sm:text-sm md:text-base font-semibold text-gray-900">{testimonial.name}</div>
                  <div className="text-[10px] sm:text-xs md:text-sm text-gray-600">{testimonial.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-10 sm:py-14 md:py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="text-center mb-8 sm:mb-10 md:mb-12 lg:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              Simple, transparent pricing
            </h2>
            <p className="text-sm sm:text-base md:text-lg lg:text-xl text-gray-600 mb-2 sm:mb-3 md:mb-4 px-2 sm:px-4">
              Start with a 7-day free trial. No credit card required.
            </p>
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 rounded-full bg-orange-100 border border-orange-200 text-[10px] sm:text-xs md:text-sm text-orange-700">
              <Clock className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4" />
              <span className="font-medium">Free setup worth UGX 50,000</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8 max-w-5xl mx-auto">
            {[
              {
                name: "Free Trial",
                price: "Free",
                period: "7 days",
                description: "Perfect for trying out Kulyakunywa",
                features: [
                  "Up to 10 tables",
                  "QR code ordering",
                  "Basic analytics",
                  "Email support"
                ],
                cta: "Start Free Trial",
                popular: false,
                badge: "Risk Free"
              },
              {
                name: "Basic",
                price: "UGX 85,000",
                period: "/month",
                description: "For growing businesses",
                features: [
                  "Up to 50 tables",
                  "Advanced analytics",
                  "Staff management",
                  "Mobile money integration",
                  "Priority support"
                ],
                cta: "Start Basic Plan",
                popular: true,
                badge: "Most Popular"
              },
              {
                name: "Premium",
                price: "UGX 150,000",
                period: "/month",
                description: "For business chains",
                features: [
                  "Unlimited tables",
                  "Multi-location support",
                  "Custom integrations",
                  "Dedicated account manager",
                  "24/7 phone support"
                ],
                cta: "Go Premium",
                popular: false,
                badge: "Best Value"
              }
            ].map((plan, index) => (
              <div key={index} className={`p-4 sm:p-6 md:p-8 rounded-xl sm:rounded-2xl border-2 transition-all duration-300 hover:shadow-2xl ${
                plan.popular 
                  ? 'border-emerald-500 bg-emerald-50/50 relative md:scale-105 shadow-xl' 
                  : 'border-gray-200 bg-white hover:border-emerald-300'
              }`}>
                {plan.badge && (
                  <div className="absolute -top-2 sm:-top-3 md:-top-4 left-1/2 transform -translate-x-1/2">
                    <span className={`px-2 sm:px-3 md:px-4 py-1 sm:py-1.5 md:py-2 rounded-full text-[10px] sm:text-xs md:text-sm font-medium ${
                      plan.popular 
                        ? 'bg-emerald-500 text-white' 
                        : 'bg-gray-900 text-white'
                    }`}>
                      {plan.badge}
                    </span>
                  </div>
                )}
                
                <div className="text-center mb-4 sm:mb-6 md:mb-8">
                  <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 mb-1 sm:mb-2">{plan.name}</h3>
                  <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-1 sm:mb-2">
                    {plan.price}
                    <span className="text-sm sm:text-base md:text-lg font-normal text-gray-600">{plan.period}</span>
                  </div>
                  <p className="text-xs sm:text-sm md:text-base text-gray-600">{plan.description}</p>
                </div>

                <ul className="space-y-2 sm:space-y-3 md:space-y-4 mb-4 sm:mb-6 md:mb-8">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
                      <Check className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 text-emerald-500 flex-shrink-0" />
                      <span className="text-[11px] sm:text-xs md:text-sm sm:text-base text-gray-700">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link to="/dashboard" className="block">
                  <Button 
                    className={`w-full py-2 sm:py-2.5 md:py-3 lg:py-4 text-xs sm:text-sm md:text-base lg:text-lg font-bold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 relative overflow-hidden group ${
                      plan.popular 
                        ? 'bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-500 text-white' 
                        : 'bg-gray-900 hover:bg-gray-800 border-2 border-gray-700 hover:border-gray-600 text-white'
                    }`}
                  >
                    <span className="relative z-10 flex items-center justify-center">
                      {plan.cta}
                      {plan.popular && <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 ml-1 sm:ml-2" />}
                    </span>
                    <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${
                      plan.popular 
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-600' 
                        : 'bg-gradient-to-r from-gray-800 to-gray-900'
                    }`}></div>
                  </Button>
                </Link>
                
                {plan.popular && (
                  <p className="text-center text-[10px] sm:text-xs md:text-sm text-emerald-600 mt-1.5 sm:mt-2 md:mt-3 font-medium">
                    ⚡ Most businesses choose this plan
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-10 sm:py-14 md:py-16 lg:py-24 bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}></div>
        </div>
        
        <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-6 text-center relative z-10">
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-2 sm:mb-3 md:mb-4 md:mb-6">
            Ready to transform your business?
          </h2>
          <p className="text-sm sm:text-base md:text-lg lg:text-xl text-emerald-100 mb-2 sm:mb-3 md:mb-4">
            Join hundreds of businesses already using Kulyakunywa to deliver better experiences.
          </p>
          <p className="text-xs sm:text-sm md:text-base lg:text-lg text-emerald-200 mb-4 sm:mb-6 md:mb-8 lg:mb-10 font-medium">
            🚀 Setup takes less than 5 minutes • 📈 See results in your first week
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 md:gap-4">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto bg-white text-emerald-600 hover:bg-emerald-50 px-4 sm:px-6 md:px-8 lg:px-10 py-2.5 sm:py-3 md:py-4 lg:py-5 text-xs sm:text-sm md:text-base lg:text-lg font-bold shadow-2xl hover:shadow-white/25 transition-all duration-300 transform hover:scale-105 border-2 border-white relative overflow-hidden group">
                <span className="relative z-10">Start Your Free Trial</span>
                <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 ml-1 sm:ml-2 md:ml-3 relative z-10" />
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-50 to-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Button>
            </Link>
            <Link to="/demo" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto bg-white text-emerald-600 hover:bg-white px-4 sm:px-6 md:px-8 lg:px-10 py-2.5 sm:py-3 md:py-4 lg:py-5 text-xs sm:text-sm md:text-base lg:text-lg font-bold shadow-2xl hover:shadow-white/25 transition-all duration-300 transform hover:scale-105 border-2 border-white">
                Watch Demo First
              </Button>
            </Link>
          </div>
          
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 md:gap-4 lg:gap-6 mt-4 sm:mt-6 md:mt-8 text-emerald-100 text-[10px] sm:text-xs md:text-sm">
            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4" />
              <span>No credit card required</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4" />
              <span>Cancel anytime</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2">
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4" />
              <span>24/7 support</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 sm:py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3 md:mb-4">
                <div className="h-6 w-6 sm:h-7 sm:w-7 md:h-8 md:w-8 rounded-lg bg-emerald-600 flex items-center justify-center">
                  <Coffee className="h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 text-white" />
                </div>
                <span className="font-semibold text-sm sm:text-base md:text-lg lg:text-xl">Kulyakunywa</span>
              </div>
              <p className="text-xs sm:text-sm md:text-base text-gray-400 mb-3 sm:mb-4 md:mb-6 max-w-md">
                Modern business management system built for Ugandan businesses. 
                Streamline operations and delight customers.
              </p>
              <div className="text-[10px] sm:text-xs md:text-sm text-gray-500">
                © 2024 Kulyakunywa. All rights reserved.
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-2 sm:mb-3 md:mb-4 text-xs sm:text-sm md:text-base">Product</h4>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm md:text-base text-gray-400">
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-white transition-colors">Pricing</a></li>
                <li><Link to="/demo" className="hover:text-white transition-colors">Demo</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-2 sm:mb-3 md:mb-4 text-xs sm:text-sm md:text-base">Support</h4>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm md:text-base text-gray-400">
                <li><a href="mailto:kulyakunywa@gmail.com" className="hover:text-white transition-colors">Contact</a></li>
                <li><a href="tel:+256700000000" className="hover:text-white transition-colors">+256 766 751 907</a></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}