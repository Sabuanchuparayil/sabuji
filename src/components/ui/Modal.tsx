"use client";

import { type ReactNode } from "react";
import { Dialog } from "./Dialog";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/** Legacy modal API — delegates to accessible Dialog (isOpen → open). */
export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  return (
    <Dialog open={isOpen} onClose={onClose} title={title ?? ""}>
      {children}
    </Dialog>
  );
}
