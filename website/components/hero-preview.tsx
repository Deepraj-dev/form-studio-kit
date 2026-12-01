"use client"

import { useState } from "react"
import { Dropdown, Input } from "form-studio-kit/controls"
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react"
import { Braces, GripVertical, Layers, Workflow } from "lucide-react"

export function HeroPreview() {
  const [account, setAccount] = useState("business")
  const companyVisible = account === "business"
  const reduced = useReducedMotion()

  return (
    <MotionConfig reducedMotion="user">
      <section className="hero-demo" aria-label="Onboarding visibility example">
        <div className="hero-demo__top">
          <span className="hero-demo__title"><Workflow size={17} aria-hidden="true" /> Onboarding example</span>
        </div>
        <div className="hero-demo__body">
          <div className="hero-demo__canvas">
            <div className="hero-demo__label"><Layers size={14} aria-hidden="true" /> Form fields</div>
            <div className="hero-demo__field"><GripVertical size={16} aria-hidden="true" /><span>Work email</span><small>Email</small></div>
            <div className="hero-demo__field hero-demo__field--active"><GripVertical size={16} aria-hidden="true" /><span>Account type</span><small>Select</small></div>
            <div className="hero-demo__field"><GripVertical size={16} aria-hidden="true" /><span>Company name</span><small>Text</small></div>
          </div>
          <div className="hero-demo__preview">
            <div className="hero-demo__label">Try the condition</div>
            <label htmlFor="demo-account">Account type</label>
            <Dropdown id="demo-account" value={account} onValueChange={setAccount}
              options={[{ value: "personal", label: "Personal" }, { value: "business", label: "Business" }]} />
            <AnimatePresence initial={false}>
              {companyVisible && (
                <motion.div key="company" initial={reduced ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: reduced ? 0 : .22 }} className="hero-demo__conditional">
                  <label htmlFor="demo-company">Company name</label>
                  <Input id="demo-company" placeholder="Acme Studio" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div className="hero-demo__bottom" role="status">
          <Braces size={15} aria-hidden="true" /> {companyVisible ? "Company name is shown for Business." : "Company name is hidden for Personal."}
        </div>
      </section>
    </MotionConfig>
  )
}
