"use client";
import { AppShell } from "@/components/ui/AppShell";
import { RuleVerificationMatrix } from "@/components/anm/RuleVerificationMatrix";
export default function RulesPage() {
  return (
    <AppShell mode="anm">
      <div className="mx-auto max-w-4xl text-teal-950">
        <RuleVerificationMatrix />
      </div>
    </AppShell>
  );
}
