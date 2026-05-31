import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, Circle, ArrowLeft, ArrowRight } from "lucide-react";
import ProductCatalogImport from "./ProductCatalogImport";
import { DrinkCategory } from "@/types/bar";

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

interface OnboardingWizardProps {
  tenantId: string;
  onComplete: () => void;
  onAddProducts: (products: Array<{
    name: string;
    category: DrinkCategory;
    price: number;
    description: string;
    image: string;
    abv?: number;
    available: boolean;
    popular: boolean;
  }>) => void;
}

export default function OnboardingWizard({ tenantId, onComplete, onAddProducts }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<OnboardingStep[]>([
    {
      id: "welcome",
      title: "Welcome",
      description: "Get started with your bar setup",
      completed: false,
    },
    {
      id: "products",
      title: "Menu Setup",
      description: "Import products from our catalog",
      completed: false,
    },
    {
      id: "tables",
      title: "Table Layout",
      description: "Set up your floor plan",
      completed: false,
    },
    {
      id: "staff",
      title: "Team Invites",
      description: "Invite your staff members",
      completed: false,
    },
  ]);

  const markStepCompleted = (stepIndex: number) => {
    const newSteps = [...steps];
    newSteps[stepIndex].completed = true;
    setSteps(newSteps);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      markStepCompleted(currentStep);
      setCurrentStep(currentStep + 1);
    } else {
      markStepCompleted(currentStep);
      onComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleProductImport = (products: Parameters<typeof onAddProducts>[0]) => {
    onAddProducts(products);
    markStepCompleted(1); // Mark products step as completed
    handleNext();
  };

  const handleSkipProducts = () => {
    markStepCompleted(1);
    handleNext();
  };

  const progress = ((steps.filter(s => s.completed).length + (currentStep > 0 ? 1 : 0)) / steps.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-semibold">Setup Your Bar</h1>
            <div className="text-sm text-muted-foreground">
              Step {currentStep + 1} of {steps.length}
            </div>
          </div>
          <Progress value={progress} className="mb-4" />
          
          {/* Step indicators */}
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className="flex items-center gap-2">
                  {step.completed ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : index === currentStep ? (
                    <Circle className="h-5 w-5 text-primary fill-primary" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                  <div className="hidden sm:block">
                    <p className="text-sm font-medium">{step.title}</p>
                    <p className="text-xs text-muted-foreground">{step.description}</p>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <div className="w-8 h-px bg-border mx-4 hidden sm:block" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <Card className="p-6">
          {currentStep === 0 && <WelcomeStep onNext={handleNext} />}
          {currentStep === 1 && (
            <ProductCatalogImport
              onImport={handleProductImport}
              onSkip={handleSkipProducts}
            />
          )}
          {currentStep === 2 && <TablesStep onNext={handleNext} onBack={handleBack} />}
          {currentStep === 3 && <StaffStep onNext={handleNext} onBack={handleBack} />}
        </Card>
      </div>
    </div>
  );
}

function WelcomeStep({ onNext }: { onNext: () => void }) {
  return (
    <div className="text-center space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold">Welcome to Bar OS!</h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Let's get your bar set up in just a few minutes. We'll help you import products, 
          set up tables, and invite your team.
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
        <div className="p-4 rounded-lg bg-muted/50">
          <h3 className="font-medium mb-2">📋 Quick Menu Setup</h3>
          <p className="text-sm text-muted-foreground">
            Import from our catalog of popular Ugandan products with suggested pricing
          </p>
        </div>
        <div className="p-4 rounded-lg bg-muted/50">
          <h3 className="font-medium mb-2">🪑 Table Management</h3>
          <p className="text-sm text-muted-foreground">
            Set up your floor plan and table layout for efficient service
          </p>
        </div>
        <div className="p-4 rounded-lg bg-muted/50">
          <h3 className="font-medium mb-2">👥 Team Collaboration</h3>
          <p className="text-sm text-muted-foreground">
            Invite staff members and assign roles for smooth operations
          </p>
        </div>
      </div>
      
      <Button onClick={onNext} size="lg" className="gap-2">
        Get Started <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

function TablesStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Set Up Your Tables</h2>
        <p className="text-muted-foreground">
          Add tables to your floor plan. You can always modify this later.
        </p>
      </div>
      
      <div className="bg-muted/50 p-8 rounded-lg text-center">
        <p className="text-muted-foreground mb-4">
          Table layout setup will be available here. For now, we'll create a default setup.
        </p>
        <p className="text-sm text-muted-foreground">
          Default: 10 tables with 4 seats each in the Main zone
        </p>
      </div>
      
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button onClick={onNext} className="gap-2">
          Continue <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function StaffStep({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Invite Your Team</h2>
        <p className="text-muted-foreground">
          Add staff members to help run your bar. You can invite more people later.
        </p>
      </div>
      
      <div className="bg-muted/50 p-8 rounded-lg text-center">
        <p className="text-muted-foreground mb-4">
          Staff invitation system will be available here.
        </p>
        <p className="text-sm text-muted-foreground">
          You can invite managers, bartenders, waiters, and cashiers from the Team page.
        </p>
      </div>
      
      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button onClick={onNext} className="gap-2">
          Complete Setup <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}