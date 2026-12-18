"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("이메일 주소를 복사하세요", email);
    }
  }

  return (
    <Button variant="outline" size="lg" onClick={copy} aria-live="polite">
      {copied ? <Check /> : <Copy />}
      {copied ? "복사했어요" : "주소 복사"}
    </Button>
  );
}
