import type React from "react";
import { getLogger } from "@/shared/config";
import { Button, toast } from "@/shared/ui";
import { buildAssessmentUrl } from "../lib/buildAssessmentUrl";

interface StartAssessmentButtonProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "outline" | "ghost";
  children?: React.ReactNode;
}

export const StartAssessmentButton: React.FC<StartAssessmentButtonProps> = ({
  className,
  size = "md",
  variant = "primary",
  children,
}) => {
  const handleStart = () => {
    try {
      window.location.href = buildAssessmentUrl();
    } catch (err) {
      getLogger("StartAssessment").error("Failed to resolve SkillPassport URL", err);
      toast.error("Unable to start assessment: service configuration is missing.");
    }
  };

  return (
    <Button type="button" onClick={handleStart} size={size} variant={variant} className={className}>
      {children || "Take Assessment"}
    </Button>
  );
};
