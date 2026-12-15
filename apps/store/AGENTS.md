# Web frontend

Read DESIGN.md, PRODUCT.md and ../../docs/design/COMPONENTS.md before UI changes. Keep direction C and the existing Radix/lucide foundation. New native button/input/select/table/label elements and hand-written SVG are forbidden by eslint.design.mjs; legacy occurrences are counted in eslint.design-baseline.json and may only decrease. Run the baseline script with --update after migrating a legacy file; never reinitialize the baseline for routine work.

The root CI-only build/test/screenshot rule applies. The Stop hook checks the current commit's store-screenshots workflow instead of starting a local server. Review the resulting Chinese and English images at 390, 820 and 1440 px before declaring UI work complete. A successful screenshot job is not visual sign-off.
