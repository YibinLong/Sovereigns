const key = "sovereigns.presentation";
const fields = ["fixed", "subdued", "reduce", "alternate", "unmarked"] as const;
type Option = (typeof fields)[number];

export function installPreferences(online: boolean) {
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = Object.fromEntries(
    fields.map((name) => [
      name,
      document.querySelector<HTMLInputElement>("#" + name)!,
    ]),
  ) as Record<Option, HTMLInputElement>;
  const dialog = document.querySelector<HTMLDialogElement>("#mixer")!;
  document.querySelector<HTMLButtonElement>("#sound")!.onclick = () =>
    dialog.showModal();
  controls.alternate.closest("label")!.hidden = online;
  let userReduced = false;
  let systemReduced = system.matches;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const name of fields) controls[name].checked = saved?.[name] === true;
    userReduced = controls.reduce.checked;
  } catch {
    /* Defaults also work without storage. */
  }
  const preferences = {
    get unmarked() {
      return controls.unmarked.checked;
    },
    get reduced() {
      return systemReduced || userReduced;
    },
    get fixed() {
      return controls.fixed.checked;
    },
    get subdued() {
      return controls.subdued.checked;
    },
    get alternate() {
      return !online && controls.alternate.checked;
    },
    changed: () => {},
  };
  function refresh() {
    systemReduced = system.matches;
    controls.reduce.checked = preferences.reduced;
    controls.reduce.disabled = systemReduced;
    document.querySelector<HTMLElement>("#motion-source")!.hidden =
      !systemReduced;
    document.querySelector<HTMLSelectElement>("#pace")!.title =
      preferences.reduced ? "Reduced motion overrides tempo" : "";
    preferences.changed();
  }
  for (const name of fields)
    controls[name].onchange = () => {
      if (name === "reduce") userReduced = controls.reduce.checked;
      const saved = Object.fromEntries(
        fields.map((k) => [k, controls[k].checked]),
      );
      saved.reduce = userReduced;
      try {
        localStorage.setItem(key, JSON.stringify(saved));
      } catch {
        /* Session only. */
      }
      refresh();
    };
  system.addEventListener("change", refresh);
  refresh();
  return preferences;
}
export type Preferences = ReturnType<typeof installPreferences>;
