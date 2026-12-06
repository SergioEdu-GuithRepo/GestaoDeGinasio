/**
 * Sincroniza estados ARIA (`aria-invalid`, `aria-describedby` dinâmico e anúncio
 * educado via live region) com `:user-invalid`, além de fallback para browsers antigos.
 */
export function initFormValidationSync(): void {
  if (typeof document === "undefined") return;

  const supportsUserInvalid = typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.className = "visually-hidden";
  document.body.append(announcer);

  let announceTimer: ReturnType<typeof setTimeout> | undefined;
  let announcedField: HTMLElement | null = null;
  const flagged = new WeakSet<HTMLElement>();
  const announced = new WeakSet<HTMLElement>();
  const dirty = new WeakMap<HTMLElement, { interacted: boolean; blurred: boolean }>();

  const linkError = (el: HTMLElement, shown: boolean) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const announceError = (el: HTMLElement) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const errorNode = document.getElementById(errorId);
    if (!errorNode) return;
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = errorNode.textContent?.trim() || "";
    }, 400);
  };

  const syncAria = (target: EventTarget | null, shouldAnnounce = false) => {
    if (
      !(
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      )
    ) {
      return;
    }

    let isInvalid = false;
    if (supportsUserInvalid) {
      isInvalid = target.matches(":user-invalid");
    } else {
      const state = dirty.get(target);
      isInvalid = Boolean(state?.interacted && state?.blurred && !target.validity.valid);
      target.classList.toggle("user-invalid-fallback", isInvalid);
    }

    if (isInvalid) {
      if (shouldAnnounce && !announced.has(target)) {
        announceError(target);
        announced.add(target);
      }
      target.setAttribute("aria-invalid", "true");
      linkError(target, true);
      flagged.add(target);
    } else if (flagged.has(target) || target.getAttribute("aria-invalid") !== "true") {
      target.setAttribute("aria-invalid", "false");
      linkError(target, false);
      flagged.delete(target);
      announced.delete(target);
      if (announcedField === target) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  document.addEventListener(
    "blur",
    (e) => {
      if (e.target instanceof HTMLElement) {
        const s = dirty.get(e.target) ?? { interacted: false, blurred: false };
        s.blurred = true;
        dirty.set(e.target, s);
      }
      syncAria(e.target, true);
    },
    true,
  );

  document.addEventListener("input", (e) => {
    if (e.target instanceof HTMLElement) {
      const s = dirty.get(e.target) ?? { interacted: false, blurred: false };
      s.interacted = true;
      dirty.set(e.target, s);
    }
    syncAria(e.target, false);
  });

  document.addEventListener(
    "change",
    (e) => {
      if (e.target instanceof HTMLElement) {
        const s = dirty.get(e.target) ?? { interacted: false, blurred: false };
        s.interacted = true;
        s.blurred = true;
        dirty.set(e.target, s);
      }
      syncAria(e.target, true);
    },
    true,
  );

  document.addEventListener(
    "invalid",
    (e) => {
      if (e.target instanceof HTMLElement) {
        dirty.set(e.target, { interacted: true, blurred: true });
        announced.add(e.target);
      }
      syncAria(e.target, false);
    },
    true,
  );
}
