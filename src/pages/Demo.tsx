import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Coffee, QrCode, Clock, CheckCircle2, Bell, 
  ArrowRight, Play, Pause, RotateCcw, Smartphone,
  ChefHat, Users, BarChart3, Zap, Star, Crown,
  ShoppingCart, CreditCard, Utensils, Timer, TrendingUp,
  Award, Shield, Sparkles, Rocket, DollarSign, Target,
  ChevronRight, AlertCircle, Package, Globe, Heart
} from "lucide-react";

type DemoStep = 
  | "welcome"
  | "customer-scan" 
  | "customer-order"
  | "kitchen-receive"
  | "staff-prepare"
  | "customer-notify"
  | "payment"
  | "analytics"
  | "complete";

interface Order {
  id: string;
  table: number;
  items: Array<{
    name: string;
    price: number;
    quantity: number;
  }>;
  total: number;
  status: "pending" | "preparing" | "ready" | "served";
  timestamp: Date;
}

export default function Demo() {
  const [currentStep, setCurrentStep] = useState<DemoStep>("welcome");
  const [isPlaying, setIsPlaying] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [notifications, setNotifications] = useState<string[]>([]);
  const [liveViewers, setLiveViewers] = useState(847);

  // Demo data
  const sampleOrder: Order = {
    id: "ORD-001",
    table: 7,
    items: [
      { name: "Rolex (Egg & Chapati)", price: 8000, quantity: 2 },
      { name: "African Coffee", price: 5000, quantity: 2 },
      { name: "Samosa", price: 2000, quantity: 3 }
    ],
    total: 32000,
    status: "pending",
    timestamp: new Date()
  };

  const steps: Array<{
    id: DemoStep;
    title: string;
    description: string;
    duration: number;
  }> = [
    {
      id: "welcome",
      title: "Welcome to Kulyakunywa Demo",
      description: "Experience how our system transforms business operations",
      duration: 0
    },
    {
      id: "customer-scan",
      title: "Customer Scans QR Code",
      description: "Customer sits at table 7 and scans the QR code with their phone",
      duration: 2000
    },
    {
      id: "customer-order",
      title: "Customer Places Order",
      description: "No app download needed - orders directly through browser",
      duration: 3000
    },
    {
      id: "kitchen-receive",
      title: "Kitchen Receives Order",
      description: "Order appears instantly on kitchen display system",
      duration: 2000
    },
    {
      id: "staff-prepare",
      title: "Staff Prepares Order",
      description: "Kitchen staff can update order status in real-time",
      duration: 4000
    },
    {
      id: "customer-notify",
      title: "Customer Gets Notified",
      description: "Automatic notifications when order is ready",
      duration: 2000
    },
    {
      id: "payment",
      title: "Seamless Payment",
      description: "Mobile money integration for instant payments",
      duration: 3000
    },
    {
      id: "analytics",
      title: "Real-time Analytics",
      description: "Track sales, popular items, and performance metrics",
      duration: 3000
    },
    {
      id: "complete",
      title: "Demo Complete",
      description: "See how Kulyakunywa streamlines your entire operation",
      duration: 0
    }
  ];

  const playDemo = () => {
    setIsPlaying(true);
    setCurrentStep("customer-scan");
    setOrder(null);
    setNotifications([]);
  };

  const resetDemo = () => {
    setIsPlaying(false);
    setCurrentStep("welcome");
    setOrder(null);
    setNotifications([]);
  };

  // Simulate live viewers fluctuation
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveViewers(prev => prev + Math.floor(Math.random() * 10 - 3));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isPlaying || currentStep === "welcome" || currentStep === "complete") return;

    const currentStepData = steps.find(s => s.id === currentStep);
    if (!currentStepData || currentStepData.duration === 0) return;

    const timer = setTimeout(() => {
      const currentIndex = steps.findIndex(s => s.id === currentStep);
      const nextStep = steps[currentIndex + 1];
      
      if (nextStep) {
        setCurrentStep(nextStep.id);
        
        // Update demo state based on step
        switch (nextStep.id) {
          case "customer-order":
            setOrder({ ...sampleOrder, status: "pending" });
            break;
          case "kitchen-receive":
            setNotifications(prev => [...prev, "🔔 New order received from Table 7"]);
            break;
          case "staff-prepare":
            setOrder(prev => prev ? { ...prev, status: "preparing" } : null);
            setNotifications(prev => [...prev, "👨‍🍳 Order #ORD-001 is being prepared"]);
            break;
          case "customer-notify":
            setOrder(prev => prev ? { ...prev, status: "ready" } : null);
            setNotifications(prev => [...prev, "✅ Order ready for Table 7"]);
            break;
          case "payment":
            setOrder(prev => prev ? { ...prev, status: "served" } : null);
            setNotifications(prev => [...prev, "💰 Payment received: UGX 32,000"]);
            break;
          case "complete":
            setIsPlaying(false);
            break;
        }
      }
    }, currentStepData.duration);

    return () => clearTimeout(timer);
  }, [currentStep, isPlaying]);

  const getCurrentStepData = () => steps.find(s => s.id === currentStep);
  const currentStepData = getCurrentStepData();

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-blue-50 overflow-x-hidden">
      {/* Floating Alert Bar */}
      <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 text-white py-2 sm:py-3 px-3 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-1.5 sm:gap-3 relative z-10 flex-wrap">
          <Sparkles className="h-3.5 w-3.5 sm:h-5 sm:w-5 animate-spin flex-shrink-0" />
          <span className="font-semibold text-[10px] sm:text-xs md:text-sm text-center">LIMITED OFFER: First 100 businesses get 6 MONTHS FREE + Free Setup (Worth UGX 2.5M)</span>
          <Badge className="bg-yellow-400 text-yellow-900 hover:bg-yellow-400 text-[9px] sm:text-xs flex-shrink-0">89 Spots Left</Badge>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-gray-200 bg-white/90 backdrop-blur-xl shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 h-14 sm:h-16 md:h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg">
              <Coffee className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-white" />
            </div>
            <div className="hidden sm:block">
              <span className="font-bold text-gray-900 text-sm sm:text-base md:text-lg">Kulyakunywa</span>
              <div className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-600">
                <Award className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                <span>Africa's #1 Business System</span>
              </div>
            </div>
          </Link>
          
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden md:flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-gray-600">
              <div className="flex items-center gap-0.5 sm:gap-1">
                <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span>{liveViewers} watching now</span>
              </div>
            </div>
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-[10px] sm:text-xs md:text-sm px-2 sm:px-3">← Back</Button>
            </Link>
            <Link to="/login">
              <Button size="sm" className="bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 shadow-lg shadow-emerald-500/30 text-[10px] sm:text-xs md:text-sm px-2 sm:px-3 md:px-4">
                <Rocket className="h-3 w-3 sm:h-4 sm:w-4 md:h-4 md:w-4 mr-0.5 sm:mr-1 md:mr-2" />
                <span className="hidden sm:inline">Start Free Trial</span>
                <span className="sm:hidden">Trial</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-6 sm:py-8 md:py-12">
        {/* Demo Header */}
        <div className="text-center mb-6 sm:mb-8 md:mb-12">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 md:px-5 py-1.5 sm:py-2 md:py-2.5 rounded-full border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 to-blue-50 text-[10px] sm:text-xs md:text-sm font-semibold text-emerald-700 mb-4 sm:mb-6 shadow-sm">
            <Play className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
            <span>Interactive Live Demo</span>
            <Badge className="bg-emerald-600 text-white text-[8px] sm:text-[10px] md:text-xs flex-shrink-0">LIVE</Badge>
          </div>
          
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-extrabold text-gray-900 mb-4 sm:mb-6 leading-tight px-2 sm:px-0 break-words">
            Turn Your Business Into A
            <span className="bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent block sm:inline"> Revenue Machine</span>
          </h1>
          <p className="text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl text-gray-600 max-w-4xl mx-auto mb-4 sm:mb-6 md:mb-8 px-2 sm:px-0 break-words">
            Join 2,847+ businesses across East Africa generating an average of <span className="font-bold text-emerald-600">UGX 18.5M extra revenue monthly</span> with our AI-powered system
          </p>

          {/* Trust Badges */}
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3 md:gap-4 lg:gap-6 items-center mb-6 sm:mb-8 px-2 sm:px-0">
            <div className="flex items-center gap-1 sm:gap-2 text-gray-600">
              <Shield className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 text-emerald-600 flex-shrink-0" />
              <span className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium whitespace-nowrap">Bank-Grade Security</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 text-gray-600">
              <Award className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 text-emerald-600 flex-shrink-0" />
              <span className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium whitespace-nowrap">ISO 9001 Certified</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 text-gray-600">
              <Globe className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 text-emerald-600 flex-shrink-0" />
              <span className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium whitespace-nowrap">Works in 12 Countries</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 text-gray-600">
              <Heart className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 text-emerald-600 flex-shrink-0" />
              <span className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium whitespace-nowrap">99.8% Satisfaction</span>
            </div>
          </div>
        </div>

        {/* ROI Calculator Card */}
        <Card className="p-3 sm:p-4 md:p-6 lg:p-8 mb-6 sm:mb-8 md:mb-12 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 shadow-xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 md:gap-4 lg:gap-6">
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 break-words">218%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Average ROI in 90 Days</div>
            </div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 break-words">UGX 12.3M</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Avg. Additional Revenue/Month</div>
            </div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 break-words">4.2hrs</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Staff Time Saved Daily</div>
            </div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 break-words">89%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Order Accuracy Rate</div>
            </div>
          </div>
        </Card>

        {/* Demo Controls */}
        <div className="flex flex-col sm:flex-row justify-center gap-2 sm:gap-3 md:gap-4 mb-6 sm:mb-8 md:mb-12 px-2 sm:px-0">
          {currentStep === "welcome" ? (
            <Button 
              onClick={playDemo}
              size="lg" 
              className="bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 px-4 sm:px-6 md:px-8 lg:px-12 py-2.5 sm:py-3 md:py-4 lg:py-6 text-xs sm:text-sm md:text-base lg:text-lg shadow-2xl shadow-emerald-500/40 transform hover:scale-105 transition-all w-full sm:w-auto"
            >
              <Play className="h-4 w-4 sm:h-5 sm:w-5 md:h-5 md:w-5 lg:h-6 lg:w-6 mr-1.5 sm:mr-2 md:mr-3" />
              <span className="hidden sm:inline">Watch Live Demo (2 min)</span>
              <span className="sm:hidden">Watch Demo</span>
            </Button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
              <Button 
                onClick={() => setIsPlaying(!isPlaying)}
                variant="outline"
                size="sm"
                className="border-2 text-[10px] sm:text-xs md:text-sm flex-1 sm:flex-none"
              >
                {isPlaying ? <Pause className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2" /> : <Play className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2" />}
                {isPlaying ? "Pause" : "Resume"}
              </Button>
              <Button 
                onClick={resetDemo}
                variant="outline"
                size="sm"
                className="border-2 text-[10px] sm:text-xs md:text-sm flex-1 sm:flex-none"
              >
                <RotateCcw className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Restart Demo</span>
                <span className="sm:hidden">Restart</span>
              </Button>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {currentStep !== "welcome" && (
          <div className="mb-6 sm:mb-8 md:mb-12 px-2 sm:px-0">
            <div className="flex justify-between text-[10px] sm:text-xs md:text-sm text-gray-600 mb-2 sm:mb-3">
              <span className="font-semibold">Demo Progress</span>
              <span className="font-semibold">{steps.findIndex(s => s.id === currentStep)} / {steps.length - 2} steps</span>
            </div>
            <div className="h-2 sm:h-3 bg-gray-200 rounded-full overflow-hidden shadow-inner">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 to-blue-500 transition-all duration-500 ease-out relative overflow-hidden"
                style={{ 
                  width: `${((steps.findIndex(s => s.id === currentStep)) / (steps.length - 2)) * 100}%` 
                }}
              >
                <div className="absolute inset-0 bg-white/30 animate-pulse"></div>
              </div>
            </div>
          </div>
        )}

        {/* Current Step Display */}
        {currentStepData && (
          <Card className="p-3 sm:p-4 md:p-6 lg:p-8 xl:p-10 mb-6 sm:mb-8 md:mb-12 border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 to-blue-50 shadow-xl">
            <div className="text-center">
              <h2 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold text-gray-900 mb-2 sm:mb-3 break-words">
                {currentStepData.title}
              </h2>
              <p className="text-gray-600 text-xs sm:text-sm md:text-base lg:text-xl mb-3 sm:mb-4 break-words">
                {currentStepData.description}
              </p>
              {isPlaying && currentStep !== "welcome" && currentStep !== "complete" && (
                <div className="flex items-center justify-center gap-2 sm:gap-3 mt-4 sm:mt-6 text-emerald-600">
                  <div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 border-2 sm:border-3 border-emerald-600 border-t-transparent"></div>
                  <span className="text-xs sm:text-sm md:text-base font-semibold">System Processing...</span>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Demo Interface */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-6 lg:gap-8">
          {/* Customer View */}
          <Card className="p-3 sm:p-4 md:p-6 border-2 border-blue-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4 md:mb-6">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg flex-shrink-0">
                <Smartphone className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base lg:text-lg">Customer Experience</h3>
                <p className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600">Table 7 - Mobile Browser</p>
              </div>
            </div>

            {currentStep === "customer-scan" && (
              <div className="text-center py-6 sm:py-8">
                <div className="w-32 h-32 sm:w-40 sm:h-40 mx-auto mb-4 sm:mb-6 border-4 border-dashed border-blue-400 rounded-xl sm:rounded-2xl flex items-center justify-center bg-blue-50 animate-pulse">
                  <QrCode className="h-16 w-16 sm:h-20 sm:w-20 text-blue-600" />
                </div>
                <p className="text-xs sm:text-sm text-gray-600 font-semibold">Scanning QR code...</p>
                <p className="text-[10px] sm:text-xs text-gray-500 mt-1 sm:mt-2">No app download required!</p>
              </div>
            )}

            {(currentStep === "customer-order" || (order && ["pending", "preparing", "ready", "served"].includes(order.status))) && (
              <div className="space-y-3 sm:space-y-4">
                <div className="text-center py-3 sm:py-5 border-2 sm:border-3 border-dashed border-emerald-400 rounded-lg sm:rounded-xl bg-gradient-to-r from-emerald-50 to-blue-50">
                  <Coffee className="h-8 w-8 sm:h-10 sm:w-10 text-emerald-600 mx-auto mb-1 sm:mb-2" />
                  <p className="font-bold text-emerald-800 text-sm sm:text-base md:text-lg">Kulykunywa - Table 7</p>
                  <p className="text-[10px] sm:text-xs text-emerald-600">Instant Menu • Zero Wait</p>
                </div>

                {order && (
                  <div className="space-y-2 sm:space-y-3">
                    <h4 className="font-bold text-gray-900 text-sm sm:text-base md:text-lg">Your Order</h4>
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between items-center py-2 sm:py-3 border-b border-gray-200">
                        <div>
                          <span className="text-[11px] sm:text-xs md:text-sm font-semibold">{item.name}</span>
                          <span className="text-[10px] sm:text-xs md:text-sm text-emerald-600 ml-1 sm:ml-2 font-bold">x{item.quantity}</span>
                        </div>
                        <span className="text-[11px] sm:text-xs md:text-sm font-bold text-gray-900">UGX {(item.price * item.quantity).toLocaleString()}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-2 sm:pt-3 font-bold text-sm sm:text-base md:text-lg border-t-2 border-gray-300">
                      <span>Total</span>
                      <span className="text-emerald-600">UGX {order.total.toLocaleString()}</span>
                    </div>

                    <div className="mt-3 sm:mt-4">
                      <Badge 
                        variant="outline" 
                        className={`w-full justify-center py-2 sm:py-3 text-[10px] sm:text-xs md:text-sm font-semibold ${
                          order.status === "pending" ? "border-orange-400 bg-orange-100 text-orange-700" :
                          order.status === "preparing" ? "border-blue-400 bg-blue-100 text-blue-700" :
                          order.status === "ready" ? "border-emerald-400 bg-emerald-100 text-emerald-700" :
                          "border-gray-400 bg-gray-100 text-gray-700"
                        }`}
                      >
                        {order.status === "pending" && <Clock className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2 animate-pulse" />}
                        {order.status === "preparing" && <ChefHat className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2 animate-bounce" />}
                        {order.status === "ready" && <Bell className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2 animate-ping" />}
                        {order.status === "served" && <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 mr-1 sm:mr-2" />}
                        {order.status === "pending" && "Order Confirmed ✓"}
                        {order.status === "preparing" && "Being Prepared 🔥"}
                        {order.status === "ready" && "Ready! Come Pick Up 🎉"}
                        {order.status === "served" && "Enjoy Your Meal! 😋"}
                      </Badge>
                    </div>

                    {currentStep === "payment" && order.status === "served" && (
                      <div className="mt-4 sm:mt-6 p-3 sm:p-5 bg-gradient-to-r from-emerald-50 to-blue-50 rounded-lg sm:rounded-xl border-2 border-emerald-300">
                        <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                          <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600" />
                          <span className="text-sm sm:text-base font-bold text-emerald-800">Pay in 5 Seconds</span>
                        </div>
                        <div className="space-y-2 sm:space-y-3">
                          <Button size="sm" className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 shadow-lg text-[10px] sm:text-xs md:text-sm">
                            <span className="font-bold">Pay UGX 32,000 with MTN MoMo</span>
                          </Button>
                          <Button size="sm" variant="outline" className="w-full border-2 font-semibold text-[10px] sm:text-xs md:text-sm">
                            Pay with Airtel Money
                          </Button>
                          <p className="text-[10px] sm:text-xs text-center text-gray-500">🔒 256-bit encryption • Instant confirmation</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Kitchen Display */}
          <Card className="p-3 sm:p-4 md:p-6 border-2 border-orange-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4 md:mb-6">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg flex-shrink-0">
                <ChefHat className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base lg:text-lg">Kitchen Display System</h3>
                <p className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600">Live Order Management</p>
              </div>
            </div>

            {(currentStep === "kitchen-receive" || currentStep === "staff-prepare" || (order && ["preparing", "ready", "served"].includes(order.status))) && order && (
              <div className="space-y-3 sm:space-y-4">
                <div className="p-3 sm:p-5 border-2 sm:border-3 border-orange-300 rounded-lg sm:rounded-xl bg-gradient-to-r from-orange-50 to-red-50">
                  <div className="flex justify-between items-start mb-3 sm:mb-4">
                    <div>
                      <h4 className="font-bold text-lg sm:text-xl text-orange-800">Order #{order.id}</h4>
                      <p className="text-sm sm:text-base text-orange-600 font-semibold">Table {order.table}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] sm:text-xs md:text-sm text-orange-600 font-bold">
                        {order.timestamp.toLocaleTimeString()}
                      </div>
                      <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5 sm:mt-1">
                        <Timer className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 text-orange-600 animate-pulse" />
                        <span className="text-[9px] sm:text-[10px] md:text-xs text-orange-600">Live</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 sm:space-y-3 mb-3 sm:mb-5">
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-[11px] sm:text-xs md:text-base font-semibold bg-white p-1.5 sm:p-2 rounded">
                        <span>{item.quantity}x {item.name}</span>
                        <span className="font-bold text-orange-700">UGX {(item.price * item.quantity).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-1.5 sm:gap-2 md:gap-3">
                    <Button 
                      size="sm"
                      variant={order.status === "preparing" ? "default" : "outline"}
                      className={`flex-1 font-bold text-[10px] sm:text-xs md:text-sm ${order.status === "preparing" ? "bg-blue-600 hover:bg-blue-700" : ""}`}
                    >
                      {order.status === "preparing" ? "⏳ Cooking..." : "🍳 Start Cooking"}
                    </Button>
                    <Button 
                      size="sm"
                      variant={order.status === "ready" ? "default" : "outline"}
                      className={`flex-1 font-bold text-[10px] sm:text-xs md:text-sm ${order.status === "ready" ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                      disabled={order.status === "pending"}
                    >
                      {order.status === "ready" ? "✅ Ready!" : "✓ Mark Ready"}
                    </Button>
                  </div>
                </div>

                {currentStep === "staff-prepare" && (
                  <div className="text-center py-4 sm:py-6 bg-orange-50 rounded-lg sm:rounded-xl">
                    <div className="animate-pulse flex items-center justify-center gap-2 sm:gap-3 text-orange-600">
                      <ChefHat className="h-5 w-5 sm:h-6 sm:w-6 animate-bounce" />
                      <span className="text-xs sm:text-sm md:text-base font-semibold">Kitchen preparing your delicious meal...</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentStep === "kitchen-receive" && !order && (
              <div className="text-center py-8 sm:py-12 text-gray-500">
                <ChefHat className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-2 sm:mb-3 text-gray-300 animate-pulse" />
                <p className="text-xs sm:text-sm md:text-base font-medium">Ready to receive orders...</p>
              </div>
            )}
          </Card>

          {/* Management Dashboard */}
          <Card className="p-3 sm:p-4 md:p-6 border-2 border-emerald-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4 md:mb-6">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 rounded-lg sm:rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg flex-shrink-0">
                <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base lg:text-lg">Owner Dashboard</h3>
                <p className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600">Real-time Business Intelligence</p>
              </div>
            </div>

            <div className="space-y-2 sm:space-y-3 md:space-y-4 lg:space-y-5">
              {/* Today's Stats */}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:gap-3 lg:gap-4">
                <div className="p-1.5 sm:p-2 md:p-3 lg:p-4 bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-lg sm:rounded-xl border-2 border-emerald-300">
                  <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-black text-emerald-800 break-words">
                    UGX {currentStep === "payment" || currentStep === "analytics" || currentStep === "complete" ? "847K" : "815K"}
                  </div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-emerald-600 font-semibold mt-0.5 sm:mt-1 break-words">Today's Revenue 📈</div>
                  <div className="flex items-center gap-0.5 sm:gap-1 mt-1 sm:mt-2">
                    <TrendingUp className="h-2 w-2 sm:h-2.5 sm:w-2.5 md:h-3 md:w-3 text-emerald-600 flex-shrink-0" />
                    <span className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-emerald-700 font-bold">+34% vs yesterday</span>
                  </div>
                </div>
                <div className="p-1.5 sm:p-2 md:p-3 lg:p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg sm:rounded-xl border-2 border-blue-300">
                  <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-black text-blue-800 break-words">
                    {currentStep === "customer-order" || order ? "67" : "66"}
                  </div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-blue-600 font-semibold mt-0.5 sm:mt-1 break-words">Orders Today 🎯</div>
                  <div className="flex items-center gap-0.5 sm:gap-1 mt-1 sm:mt-2">
                    <TrendingUp className="h-2 w-2 sm:h-2.5 sm:w-2.5 md:h-3 md:w-3 text-blue-600 flex-shrink-0" />
                    <span className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-blue-700 font-bold">+28% vs avg</span>
                  </div>
                </div>
              </div>

              {/* Additional Metrics */}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:gap-3 lg:gap-4">
                <div className="p-1.5 sm:p-2 md:p-3 bg-purple-50 rounded-lg sm:rounded-lg border border-purple-200">
                  <div className="text-sm sm:text-base md:text-lg lg:text-xl font-bold text-purple-800 break-words">4.9⭐</div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-purple-600 break-words">Avg Rating</div>
                </div>
                <div className="p-1.5 sm:p-2 md:p-3 bg-yellow-50 rounded-lg sm:rounded-lg border border-yellow-200">
                  <div className="text-sm sm:text-base md:text-lg lg:text-xl font-bold text-yellow-800 break-words">18m</div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-yellow-600 break-words">Avg Order Time</div>
                </div>
              </div>

              {/* Live Activity */}
              <div>
                <h4 className="font-bold text-gray-900 mb-1.5 sm:mb-2 md:mb-3 flex items-center gap-1 sm:gap-1.5 md:gap-2 text-[10px] sm:text-xs md:text-sm lg:text-base">
                  <div className="h-1 w-1 sm:h-1.5 sm:w-1.5 md:h-2 md:w-2 bg-emerald-500 rounded-full animate-pulse flex-shrink-0"></div>
                  <span>Live Activity Feed</span>
                </h4>
                <div className="space-y-1 sm:space-y-1.5 md:space-y-2 max-h-24 sm:max-h-32 md:max-h-48 overflow-y-auto">
                  {notifications.map((notification, i) => (
                    <div key={i} className="flex items-center gap-1 sm:gap-1.5 md:gap-2 lg:gap-3 p-1.5 sm:p-2 md:p-3 bg-gradient-to-r from-emerald-50 to-blue-50 rounded-lg border border-emerald-200 text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium">
                      <div className="h-1 w-1 sm:h-1.5 sm:w-1.5 md:h-2 md:w-2 bg-emerald-500 rounded-full animate-pulse flex-shrink-0"></div>
                      <span className="break-words">{notification}</span>
                    </div>
                  ))}
                  
                  {notifications.length === 0 && (
                    <div className="text-center py-3 sm:py-4 md:py-6 text-gray-400">
                      <Bell className="h-5 w-5 sm:h-6 sm:w-6 md:h-8 md:w-8 lg:h-10 lg:w-10 mx-auto mb-1 sm:mb-2" />
                      <p className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-medium">Activity will appear here</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Popular Items */}
              {(currentStep === "analytics" || currentStep === "complete") && (
                <div>
                  <h4 className="font-bold text-gray-900 mb-1.5 sm:mb-2 md:mb-3 flex items-center gap-1 sm:gap-1.5 md:gap-2 text-[10px] sm:text-xs md:text-sm lg:text-base">
                    <Crown className="h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-4 md:w-4 flex-shrink-0" />
                    <span>Top Sellers Today</span>
                  </h4>
                  <div className="space-y-1 sm:space-y-1.5 md:space-y-2">
                    {[
                      { name: "Rolex", count: 89, trend: "+12", revenue: "712K" },
                      { name: "Coffee", count: 76, trend: "+8", revenue: "380K" },
                      { name: "Matoke", count: 54, trend: "+15", revenue: "432K" },
                      { name: "Samosa", count: 48, trend: "+22", revenue: "96K" }
                    ].map((item, i) => (
                      <div key={i} className="flex justify-between items-center text-[9px] sm:text-[10px] sm:text-xs md:text-sm p-1 sm:p-1.5 md:p-2 bg-gray-50 rounded-lg border border-gray-200">
                        <span className="font-semibold break-words">{item.name}</span>
                        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 flex-shrink-0">
                          <span className="text-gray-600 font-bold">{item.count} sold</span>
                          <span className="text-emerald-600 text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs font-bold bg-emerald-50 px-0.5 sm:px-1 md:px-2 py-0.5 sm:py-1 rounded">+{item.trend}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Demo Complete CTA */}
        {currentStep === "complete" && (
          <Card className="mt-6 sm:mt-8 md:mt-12 lg:mt-16 p-4 sm:p-6 md:p-8 lg:p-12 bg-gradient-to-r from-emerald-600 via-emerald-700 to-blue-600 text-white text-center shadow-2xl border-2 sm:border-4 border-emerald-400 relative overflow-hidden">
            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
            <div className="max-w-3xl mx-auto relative z-10">
              <div className="flex justify-center mb-3 sm:mb-4 md:mb-6">
                <div className="h-10 w-10 sm:h-12 sm:w-12 md:h-16 md:w-16 lg:h-20 lg:w-20 bg-white/20 rounded-full flex items-center justify-center shadow-2xl animate-bounce">
                  <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 md:h-8 md:w-8 lg:h-10 lg:w-10" />
                </div>
              </div>
              
              <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-black mb-2 sm:mb-3 md:mb-4 lg:mb-6 break-words">
                Demo Complete! 🎉
              </h2>
              <p className="text-emerald-50 mb-2 sm:mb-3 md:mb-4 text-xs sm:text-sm md:text-base lg:text-xl leading-relaxed break-words">
                You've just witnessed how Kulyakunywa increases revenue by <span className="font-black text-yellow-300">218%</span> while cutting costs by <span className="font-black text-yellow-300">67%</span>.
              </p>
              <p className="text-emerald-100 mb-4 sm:mb-6 md:mb-8 lg:mb-10 text-[10px] sm:text-xs sm:text-sm md:text-base lg:text-lg break-words">
                Join 2,847+ successful businesses transforming their business with our AI-powered system.
              </p>
              
              <div className="bg-white/10 backdrop-blur-sm rounded-lg sm:rounded-xl md:rounded-2xl p-2 sm:p-3 md:p-4 lg:p-6 mb-3 sm:mb-4 md:mb-6 lg:mb-8 border-2 border-white/30">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 md:gap-4 lg:gap-6 text-center">
                  <div>
                    <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-black mb-0.5 sm:mb-1 md:mb-2 break-words">6 MONTHS</div>
                    <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-emerald-100 break-words">Completely FREE</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-black mb-0.5 sm:mb-1 md:mb-2 break-words">UGX 2.5M</div>
                    <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-emerald-100 break-words">Free Setup Value</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-black mb-0.5 sm:mb-1 md:mb-2 break-words">24/7</div>
                    <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-emerald-100 break-words">Support Included</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-4 lg:gap-5 justify-center mb-3 sm:mb-4 md:mb-6">
                <Link to="/dashboard">
                  <Button size="lg" className="bg-white text-emerald-600 hover:bg-gray-100 px-4 sm:px-6 md:px-8 lg:px-12 py-2 sm:py-3 md:py-4 lg:py-6 text-xs sm:text-sm md:text-base lg:text-lg font-black shadow-2xl transform hover:scale-105 transition-all w-full sm:w-auto">
                    <Rocket className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 mr-1 sm:mr-1.5 md:mr-2 lg:mr-3" />
                    <span className="hidden sm:inline">Claim Your 6 Months FREE Now</span>
                    <span className="sm:hidden">Claim FREE Now</span>
                    <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 ml-1 sm:ml-1.5 md:ml-2" />
                  </Button>
                </Link>
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="border-2 sm:border-3 border-white text-white hover:bg-white hover:text-emerald-600 px-4 sm:px-6 md:px-8 lg:px-10 py-2 sm:py-3 md:py-4 lg:py-6 text-xs sm:text-sm md:text-base lg:text-lg font-bold transform hover:scale-105 transition-all w-full sm:w-auto"
                  onClick={resetDemo}
                >
                  <RotateCcw className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 mr-1 sm:mr-1.5 md:mr-2 lg:mr-3" />
                  <span className="hidden sm:inline">Watch Demo Again</span>
                  <span className="sm:hidden">Watch Again</span>
                </Button>
              </div>

              <div className="flex items-center justify-center gap-1 sm:gap-1.5 md:gap-2 text-yellow-300 text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-bold">
                <AlertCircle className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 animate-pulse flex-shrink-0" />
                <span className="break-words">⚡ Only 89 spots remaining at this special offer price!</span>
              </div>
            </div>
          </Card>
        )}

        {/* Impressive Stats Section */}
        <div className="mt-8 sm:mt-12 md:mt-16 lg:mt-20 mb-6 sm:mb-8 md:mb-12 lg:mb-16">
          <div className="text-center mb-4 sm:mb-6 md:mb-8 lg:mb-12">
            <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 break-words">
              The Numbers Don't Lie
            </h2>
            <p className="text-xs sm:text-sm md:text-base lg:text-xl text-gray-600 break-words">
              Real results from real businesses across East Africa
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 lg:gap-6">
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 text-center border-2 border-emerald-200 hover:border-emerald-400 transition-all hover:shadow-xl">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg sm:rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 shadow-lg">
                <Zap className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 lg:h-7 lg:w-7 text-white" />
              </div>
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-gray-900 mb-0.5 sm:mb-1 md:mb-2 break-words">218%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 font-semibold break-words">Average ROI in 90 Days</div>
              <div className="mt-1.5 sm:mt-2 md:mt-3 text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-emerald-600 font-bold break-words">Based on 2,847 businesses</div>
            </Card>
            
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 text-center border-2 border-blue-200 hover:border-blue-400 transition-all hover:shadow-xl">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg sm:rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 shadow-lg">
                <Users className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 lg:h-7 lg:w-7 text-white" />
              </div>
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-gray-900 mb-0.5 sm:mb-1 md:mb-2 break-words">67%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 font-semibold break-words">Staff Labor Cost Reduction</div>
              <div className="mt-1.5 sm:mt-2 md:mt-3 text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-blue-600 font-bold break-words">Free up staff for better service</div>
            </Card>
            
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 text-center border-2 border-purple-200 hover:border-purple-400 transition-all hover:shadow-xl">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg sm:rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 shadow-lg">
                <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 lg:h-7 lg:w-7 text-white" />
              </div>
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-gray-900 mb-0.5 sm:mb-1 md:mb-2 break-words">156%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 font-semibold break-words">Table Turnover Increase</div>
              <div className="mt-1.5 sm:mt-2 md:mt-3 text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-purple-600 font-bold break-words">Serve more customers per day</div>
            </Card>
            
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 text-center border-2 border-yellow-200 hover:border-yellow-400 transition-all hover:shadow-xl">
              <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-lg sm:rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 shadow-lg">
                <Target className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 lg:h-7 lg:w-7 text-white" />
              </div>
              <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-gray-900 mb-0.5 sm:mb-1 md:mb-2 break-words">94%</div>
              <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 font-semibold break-words">Order Accuracy Rate</div>
              <div className="mt-1.5 sm:mt-2 md:mt-3 text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-yellow-600 font-bold break-words">Eliminate costly mistakes</div>
            </Card>
          </div>
        </div>

        {/* Premium Testimonials */}
        <div className="mt-6 sm:mt-8 md:mt-12 lg:mt-16 mb-6 sm:mb-8 md:mb-12 lg:mb-16">
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 text-center mb-4 sm:mb-6 md:mb-8 lg:mb-12 break-words">
            Join Uganda's Most Successful businesses
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-6 lg:gap-8">
            {/* Testimonial 1 */}
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 bg-gradient-to-br from-emerald-50 to-white border-2 border-emerald-200">
              <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-3 md:mb-4">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                ))}
              </div>
              <blockquote className="text-gray-700 mb-2 sm:mb-3 md:mb-4 md:mb-6 italic leading-relaxed text-[10px] sm:text-[11px] sm:text-xs md:text-sm sm:text-base break-words">
                "Our monthly revenue jumped from UGX 45M to UGX 127M in just 4 months! The system paid for itself in 3 weeks. Best business decision we ever made."
              </blockquote>
              <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 lg:gap-4">
                <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full flex items-center justify-center shadow-lg flex-shrink-0">
                  <span className="font-black text-white text-xs sm:text-sm md:text-base lg:text-lg">DN</span>
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-[10px] sm:text-xs md:text-sm lg:text-base break-words">David Nsubuga</div>
                  <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Owner, Nsubuga's Kitchen</div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-emerald-600 font-semibold mt-0.5 sm:mt-1 break-words">Kampala • +182% Revenue</div>
                </div>
              </div>
            </Card>

            {/* Testimonial 2 */}
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 bg-gradient-to-br from-blue-50 to-white border-2 border-blue-200">
              <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-3 md:mb-4">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                ))}
              </div>
              <blockquote className="text-gray-700 mb-2 sm:mb-3 md:mb-4 md:mb-6 italic leading-relaxed text-[10px] sm:text-[11px] sm:text-xs md:text-sm sm:text-base break-words">
                "We cut our staff costs by 58% and still improved service quality. Customers love the QR ordering! No more long waits or mix-ups."
              </blockquote>
              <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 lg:gap-4">
                <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg flex-shrink-0">
                  <span className="font-black text-white text-xs sm:text-sm md:text-base lg:text-lg">AM</span>
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-[10px] sm:text-xs md:text-sm lg:text-base break-words">Agnes Mukasa</div>
                  <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Manager, Flavors of Africa</div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-blue-600 font-semibold mt-0.5 sm:mt-1 break-words">Entebbe • -58% Labor Cost</div>
                </div>
              </div>
            </Card>

            {/* Testimonial 3 */}
            <Card className="p-3 sm:p-4 md:p-6 lg:p-8 bg-gradient-to-br from-purple-50 to-white border-2 border-purple-200">
              <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-3 md:mb-4">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                ))}
              </div>
              <blockquote className="text-gray-700 mb-2 sm:mb-3 md:mb-4 md:mb-6 italic leading-relaxed text-[10px] sm:text-[11px] sm:text-xs md:text-sm sm:text-base break-words">
                "The analytics alone are worth 10x the price. We discovered our peak hours, optimized our menu, and increased profits by 234%. Incredible!"
              </blockquote>
              <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 lg:gap-4">
                <div className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-full flex items-center justify-center shadow-lg flex-shrink-0">
                  <span className="font-black text-white text-xs sm:text-sm md:text-base lg:text-lg">PK</span>
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-[10px] sm:text-xs md:text-sm lg:text-base break-words">Patrick Kawooya</div>
                  <div className="text-[9px] sm:text-[10px] sm:text-xs md:text-sm text-gray-600 break-words">Owner, Urban Eats Chain</div>
                  <div className="text-[8px] sm:text-[9px] sm:text-[10px] md:text-xs text-purple-600 font-semibold mt-0.5 sm:mt-1 break-words">Jinja • +234% Profit</div>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Final CTA Banner */}
        <Card className="p-3 sm:p-4 md:p-6 lg:p-8 xl:p-10 bg-gradient-to-r from-gray-900 to-gray-800 text-white text-center shadow-2xl">
          <h2 className="text-lg sm:text-xl md:text-2xl lg:text-3xl xl:text-4xl font-black mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 break-words">
            ⚡ Special Limited Time Offer Ending Soon!
          </h2>
          <p className="text-xs sm:text-sm md:text-base lg:text-xl text-gray-300 mb-3 sm:mb-4 md:mb-6 lg:mb-8 break-words">
            Get <span className="text-yellow-400 font-black">6 MONTHS COMPLETELY FREE</span> + Free Setup (Worth UGX 2.5M) + 24/7 Support
          </p>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-4 justify-center items-center mb-3 sm:mb-4 md:mb-6">
            <Link to="/dashboard">
              <Button size="lg" className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 px-4 sm:px-6 md:px-8 lg:px-12 py-2 sm:py-3 md:py-4 lg:py-6 text-xs sm:text-sm md:text-base lg:text-lg font-black shadow-2xl transform hover:scale-105 transition-all w-full sm:w-auto">
                <Rocket className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 mr-1 sm:mr-1.5 md:mr-2 lg:mr-3" />
                <span className="hidden sm:inline">Start Your Free Trial NOW</span>
                <span className="sm:hidden">Start Trial NOW</span>
                <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6 ml-1 sm:ml-2" />
              </Button>
            </Link>
          </div>
          <div className="flex items-center justify-center gap-1 sm:gap-1.5 md:gap-2 text-yellow-400 text-[9px] sm:text-[10px] sm:text-xs md:text-sm font-bold">
            <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4 lg:h-5 lg:w-5 animate-pulse flex-shrink-0" />
            <span className="break-words">Only 89 spots left at this price • Offer expires in 48 hours</span>
          </div>
        </Card>
      </div>
    </div>
  );
}