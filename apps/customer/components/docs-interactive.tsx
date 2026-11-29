"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, ReceiptText } from "lucide-react";
import { Button } from "./ui/button";

export function CodeExample({ code }: { code: string }) {
  const [result, setResult] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setResult("Copied");
    } catch {
      setResult("Clipboard unavailable. Select the example to copy it.");
    }
  }
  return <div className="code-box"><div className="code-toolbar"><span>HTTP example</span><button className="copy-button" type="button" onClick={copy}>{result === "Copied" ? <Check size={15}/> : <Copy size={15}/>} {result === "Copied" ? "Copied" : "Copy code"}</button></div>
    <pre tabIndex={0}><code>{code}</code></pre><span className="copy-status" role="status">{result}</span>
  </div>;
}

const steps = [
  { title: "Choose Fieldwork Studio", detail: "The workspace opens with a sample balance and recent requests.", state: "Workspace selected" },
  { title: "Enter a $185 order", detail: "Use “Studio equipment” as the description, then review the amount.", state: "Details ready" },
  { title: "Find it in Activity", detail: "The test request appears as Pending. No money moves in this walkthrough.", state: "Pending request" },
];

export function Walkthrough() {
  const [step, setStep] = useState(0);
  const current = steps[step];
  return <section className="walkthrough" aria-label="Customer request walkthrough">
    <div className="walk-progress" aria-label={`Step ${step + 1} of 3`}>{steps.map(({ title }, index) => <button type="button" key={title} className={index === step ? "current" : ""} onClick={() => setStep(index)} aria-current={index === step ? "step" : undefined} aria-label={`Step ${index + 1}: ${title}`}>{index + 1}</button>)}</div>
    <div className="walk-body" aria-live="polite"><span className="tutorial-icon"><ReceiptText size={23}/></span><div><h3>{current.title}</h3><p>{current.detail}</p><span className="status pending">{current.state}</span></div></div>
    <div className="walk-actions"><Button size="sm" variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={15}/> Previous</Button><Button size="sm" onClick={() => setStep(step === 2 ? 0 : step + 1)}>{step === 2 ? "Start again" : "Next step"} <ArrowRight size={15}/></Button></div>
  </section>;
}
