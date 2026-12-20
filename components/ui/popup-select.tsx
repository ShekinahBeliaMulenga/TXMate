"use client";

import * as React from "react";
import SelectSheet from "@/components/student/select-sheet";

type Change = { target: { value: string }; currentTarget: { value: string } };

/** The words inside an <option>: plain text, numbers, or a mix of both. */
function optionText(node: React.ReactNode): string {
  return React.Children.toArray(node).map((part) => (typeof part === "string" || typeof part === "number" ? String(part) : "")).join("").replace(/\s+/g, " ").trim();
}

/** Reads <option> elements, including ones inside fragments or lists. An option with an empty value is a real choice. */
function optionsFrom(children: React.ReactNode, found: { value: string; label: string; disabled?: boolean }[] = []) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const element = child as React.ReactElement<{ value?: string | number; disabled?: boolean; children?: React.ReactNode }>;
    if (element.type === React.Fragment) { optionsFrom(element.props.children, found); return; }
    if (element.type === "option") found.push({ value: String(element.props.value ?? optionText(element.props.children)), label: optionText(element.props.children), disabled: element.props.disabled });
  });
  return found;
}

/**
 * A choice made in a pop-up that blurs the page, in place of the browser's own dropdown. It is written like a <select>:
 * <option> children, a value and an onChange that reads event.target.value. `label` names the field and titles the pop-up.
 */
export default function PopupSelect({ label, children, className = "", value, onChange, disabled, id }: {
  label: string;
  children: React.ReactNode;
  className?: string;
  value: string | number;
  onChange?: (event: Change) => void;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <SelectSheet
      id={id}
      label={label}
      value={String(value)}
      options={optionsFrom(children)}
      disabled={disabled}
      onChange={(next) => onChange?.({ target: { value: next }, currentTarget: { value: next } })}
      className={className}
    />
  );
}
