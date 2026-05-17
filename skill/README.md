# Campaign Builder — Claude Skill

The Claude Skill version of [Campaign Builder](https://github.com/Buzzlead-dev-org/campaign-builder). Hand Claude a list of prospects + your URL, and it writes a research brief + 2 personalized cold emails per prospect.

> Two install paths.

---

## Option 1 — `claude.ai` (web)

1. **Download the skill bundle:** [↓ campaign-builder-skill.zip](https://buzzlead.io/downloads/campaign-builder-skill.zip)
2. **Upload in claude.ai:** Settings → Customize → Skills → **Upload a skill** → select the ZIP.
3. **Use it:** *"build a campaign from this list of prospects"* (attach a CSV)

---

## Option 2 — Claude Code (terminal)

```bash
mkdir -p ~/.claude/skills/campaign-builder && \
  curl -L https://raw.githubusercontent.com/Buzzlead-dev-org/campaign-builder/main/skill/SKILL.md \
  -o ~/.claude/skills/campaign-builder/SKILL.md
```

---

## API keys

Just one required.

| Var | Purpose | Where |
|---|---|---|
| `ANTHROPIC_API_KEY` | Site analysis + research + email generation | https://console.anthropic.com |

---

## See also

- npm: [`@buzzlead/campaign-builder`](https://www.npmjs.com/package/@buzzlead/campaign-builder)
- Skill landing: [buzzlead.io/resources/free-tools/campaign-builder-skill](https://buzzlead.io/resources/free-tools/campaign-builder-skill)
- Source: [github.com/Buzzlead-dev-org/campaign-builder](https://github.com/Buzzlead-dev-org/campaign-builder)
