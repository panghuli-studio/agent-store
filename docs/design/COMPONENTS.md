# Web component mapping

The storefront retains direction C, React 18 and Tailwind CSS 3. Use its existing Radix primitives and lucide-react; do not install a second UI foundation. Latest eslint-plugin-tailwindcss 4.4.0 requires Tailwind 4 and is incompatible with this stack, so the native-control gate uses ESLint's built-in no-restricted-syntax rule.

| Prototype element | Existing implementation |
|---|---|
| Dialog / drawer / mobile filters | Radix Dialog in LoginModal, DetailDrawer and FilterSheet |
| Account menu | Radix DropdownMenu in Header |
| Switch, tabs, accordion, toast | Existing Radix packages and their marketing / notice components |
| Icon | lucide-react |
| Legal document | LegalPage semantic sections and lists, existing direction C typography |
| Navigation or support link | Next Link for app routes; native anchor for external and mailto URLs |

Existing native controls are counted per file in apps/store/eslint.design-baseline.json. New files fail the ESLint rule; existing files cannot increase their count. Remove migrated entries with the baseline script's --update option. Baseline initialization belongs only to initial adoption, never routine UI changes. Do not silently turn a baseline component into a new reusable control. New interactive controls must use the existing Radix foundation and be entered here before use.

Builds, test suites and screenshots run in GitHub Actions. The Stop hook directs unfinished UI changes to the existing store-screenshots workflow rather than launching a server on the shared host. Its screenshots cover 390/820/1440px in Chinese and English with realistic seeded data. A passing workflow requires a separate human/agent reading of the resulting images; it is not itself visual approval.
