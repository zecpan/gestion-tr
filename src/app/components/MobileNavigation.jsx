"use client";

import { useState } from "react";

export default function MobileNavigation({ id, children }) {
  const [isOpen, setIsOpen] = useState(false);

  function closeAfterNavigation(event) {
    if (event.target instanceof Element && event.target.closest("a, button")) setIsOpen(false);
  }

  return <div className="mobile-navigation">
    <button
      className="mobile-navigation-toggle"
      type="button"
      aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
      aria-expanded={isOpen}
      aria-controls={id}
      onClick={() => setIsOpen((open) => !open)}>
      <span className="mobile-navigation-icon" aria-hidden="true">{isOpen ? "×" : "☰"}</span>
      <span>{isOpen ? "Fermer" : "Menu"}</span>
    </button>
    <div id={id} className={`mobile-navigation-panel${isOpen ? " is-open" : ""}`} onClick={closeAfterNavigation}>
      {children}
    </div>
  </div>;
}
