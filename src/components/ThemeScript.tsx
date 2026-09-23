export default function ThemeScript() {
  const code = `
    document.documentElement.dataset.theme = "light";
    document.documentElement.style.colorScheme = "light";

    // Vanilla mobile-drawer toggle — works before React hydrates.
    (function() {
      function setDrawer(open) {
        if (open) {
          document.documentElement.setAttribute("data-drawer", "open");
          document.body.style.overflow = "hidden";
        } else {
          document.documentElement.removeAttribute("data-drawer");
          document.body.style.overflow = "";
        }
        window.dispatchEvent(new CustomEvent("clinic-ai-drawer", { detail: { open } }));
      }
      window.__toggleDrawer = function (open) {
        if (open === undefined) {
          setDrawer(!document.documentElement.hasAttribute("data-drawer"));
        } else {
          setDrawer(!!open);
        }
      };
      document.addEventListener("click", function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        if (t.closest("[data-drawer-open]")) {
          e.preventDefault();
          setDrawer(true);
          return;
        }
        if (t.closest("[data-drawer-close]")) {
          e.preventDefault();
          setDrawer(false);
        }
      });
    })();
  `;

  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
