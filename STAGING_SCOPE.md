# LR Time — staging readiness

The original prototype implementations of audit, integrations, video surveillance, visitors, security zones and billing support are preserved on `galon-ui-prototypes` (commit `eb05a275eabaa0b172bc4a3d9ae78fad36ae773a`). On `galon-staging`, these six modules explicitly state that they are unavailable until backed by real APIs. Routes remain accessible and no simulated operations or fabricated statistics are displayed there. This is a staging scope decision, not completion of these product capabilities.

Next.js production builds must now pass TypeScript checks. Real integration of the above modules, authentication and attendance end-to-end validation, device testing, billing and Galon deployment remain separate release gates. No main branch or production environment is changed.
