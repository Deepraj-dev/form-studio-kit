"use client"

import { joinClasses } from "../join-classes.js"

import {
  autoUpdate, flip, offset, shift, size, FloatingFocusManager, FloatingPortal,
  useClick, useDismiss, useFloating, useInteractions, useListNavigation, useRole, useTypeahead,
} from "@floating-ui/react"
import { forwardRef, lazy, Suspense, useId, useRef, useState } from "react"
import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from "react"
import { z } from "zod"

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "secondary" | "primary" | "danger" | "ghost"
}
type InputProps = InputHTMLAttributes<HTMLInputElement>

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ variant = "secondary", className, type = "button", ...props }, ref) {
    return <button {...props} ref={ref} type={type} className={["fsk-button", `fsk-button--${variant}`, className].filter(Boolean).join(" ")} />
  },
)

export const Input = forwardRef<HTMLInputElement, InputProps>(
  function Input({ className, ...props }, ref) {
    return <input {...props} ref={ref} className={className ? `fsk-input ${className}` : "fsk-input"} />
  },
)

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={className ? `fsk-input fsk-textarea ${className}` : "fsk-input fsk-textarea"} />
}

export function Checkbox({ className, ...props }: Omit<InputProps, "type">) {
  return <input {...props} type="checkbox" className={className ? `fsk-checkbox ${className}` : "fsk-checkbox"} />
}

export interface DropdownProps {
  className?: string | undefined
  menuClassName?: string | undefined
  id?: string
  name?: string
  required?: boolean | undefined
  disabled?: boolean | undefined
  "aria-label"?: string
  "aria-describedby"?: string | undefined
  "aria-invalid"?: InputProps["aria-invalid"]
  value: string
  options: readonly { value: string; label: string }[]
  placeholder?: string
  onValueChange: (value: string) => void
}

function useControlPopup(open: boolean, setOpen: (open: boolean) => void, matchWidth: boolean) {
  return useFloating({
    open, onOpenChange: setOpen, placement: "bottom-start", strategy: "fixed", transform: false, whileElementsMounted: autoUpdate,
    middleware: [
      offset(8), flip({ padding: 8, fallbackPlacements: ["top-start"] }), shift({ padding: 8 }),
      size({ padding: 8, apply({ rects, availableHeight, availableWidth, elements }) {
        Object.assign(elements.floating.style, {
          maxBlockSize: `${Math.max(0, availableHeight)}px`,
          maxInlineSize: `${Math.max(0, availableWidth)}px`,
          ...(matchWidth ? { width: `${rects.reference.width}px` } : {}),
        })
      } }),
    ],
  })
}

export function Dropdown({
  name, required, disabled, value, options, className, menuClassName, placeholder = "Choose an option", onValueChange, ...triggerProps
}: DropdownProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const items = useRef<(HTMLElement | null)[]>([])
  const labels = useRef<(string | null)[]>([])
  labels.current = options.map(option => option.label)
  const selectedIndex = options.findIndex(option => option.value === value)
  const { refs, floatingStyles, context, isPositioned } = useControlPopup(open, setOpen, true)
  const click = useClick(context, { enabled: !disabled })
  const dismiss = useDismiss(context)
  const role = useRole(context, { role: "select" })
  const navigation = useListNavigation(context, {
    listRef: items, activeIndex, onNavigate: setActiveIndex, selectedIndex: selectedIndex < 0 ? null : selectedIndex,
    loop: true, enabled: !disabled,
  })
  const typeahead = useTypeahead(context, { listRef: labels, activeIndex, onMatch: index => {
    if (open) setActiveIndex(index)
    else {
      const option = options[index]
      if (option) onValueChange(option.value)
    }
  } })
  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([click, dismiss, role, navigation, typeahead])

  return (
    <>
      <Button {...getReferenceProps(triggerProps)} ref={refs.setReference}
        className={joinClasses("fsk-dropdown", className)} disabled={disabled} aria-required={required || undefined}>
        <span>{options[selectedIndex]?.label ?? placeholder}</span>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Button>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div ref={refs.setFloating} style={floatingStyles} data-positioned={isPositioned || undefined} className={joinClasses("fsk-popup fsk-dropdown-menu", menuClassName)} {...getFloatingProps()}>
              {options.map((option, index) => (
                <button key={option.value} type="button" className="fsk-dropdown-option" tabIndex={activeIndex === index ? 0 : -1}
                  ref={element => { items.current[index] = element }}
                  {...getItemProps({
                    active: activeIndex === index, selected: selectedIndex === index, "aria-selected": selectedIndex === index,
                    onClick: () => { onValueChange(option.value); setOpen(false) },
                  })}>
                  <span>{option.label}</span>
                  {selectedIndex === index && <span aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  )
}

const DayPicker = lazy(() => import("react-day-picker").then(({ DayPicker }) => ({ default: DayPicker })))
const firstCalendarMonth = new Date("0001-01-01T12:00:00")
const lastCalendarMonth = new Date("9999-12-01T12:00:00")
const isoDate = z.iso.date().refine(value => !value.startsWith("0000"))

function toCalendarDate(value: string) {
  if (!isoDate.safeParse(value).success) return undefined
  return new Date(`${value}T12:00:00`)
}

function toCalendarValue(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, "0")
  const date = String(day.getDate()).padStart(2, "0")
  return `${String(day.getFullYear()).padStart(4, "0")}-${month}-${date}`
}

type DateInputProps = Omit<InputProps, "type" | "value" | "onChange"> & {
  calendarClassName?: string | undefined
  value: string
  onValueChange: (value: string) => void
}

export function DateInput({ value, onValueChange, disabled, calendarClassName, "aria-describedby": describedBy, ...inputProps }: DateInputProps) {
  const [open, setOpen] = useState(false)
  const hintId = useId()
  const selected = toCalendarDate(value)
  const { refs, floatingStyles, context, isPositioned } = useControlPopup(open, setOpen, false)
  const click = useClick(context, { enabled: !disabled })
  const dismiss = useDismiss(context)
  const role = useRole(context, { role: "dialog" })
  const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role])

  return (
    <div className="fsk-date-control">
      <Input {...inputProps} type="text" placeholder="YYYY-MM-DD" maxLength={10} value={value} disabled={disabled}
        aria-describedby={describedBy ? `${describedBy} ${hintId}` : hintId}
        onChange={event => onValueChange(event.currentTarget.value)} />
      <span id={hintId} className="fsk-control-hint">Date format YYYY-MM-DD</span>
      <Button {...getReferenceProps()} ref={refs.setReference} className="fsk-calendar-trigger"
        variant="ghost" aria-label="Open calendar" disabled={disabled}>
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <rect x="3" y="5" width="14" height="12" rx="2" />
          <path d="M3 9h14M7 3v4m6-4v4" strokeLinecap="round" />
        </svg>
      </Button>
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false} initialFocus={-1}>
            <div ref={refs.setFloating} style={floatingStyles} data-positioned={isPositioned || undefined} className={joinClasses("fsk-popup fsk-calendar-popup", calendarClassName)}
              {...getFloatingProps({ "aria-label": "Choose a date" })}>
              <Suspense fallback={<span role="status">Loading calendar…</span>}>
                <DayPicker mode="single" autoFocus selected={selected}
                  startMonth={firstCalendarMonth} endMonth={lastCalendarMonth}
                  {...(selected ? { defaultMonth: selected } : {})}
                  onSelect={day => { onValueChange(day ? toCalendarValue(day) : ""); setOpen(false) }} />
              </Suspense>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </div>
  )
}
