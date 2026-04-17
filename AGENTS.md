<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->



## High-level Rules

- **Server actions first:** Prefer Next.js Server Actions and Server Components for fetching and mutating data. Use client components only when UI interactivity requires it.
- **No API routes by default:** Do not create or use API routes unless explicitly requested.
- **Reusable components:** Place UI components in `components/` and re-export from `components/index.ts`.
- **Shadcn primitives:** Use shadcn/ui primitives. When adding a new shadcn component run:

```bash
npx shadcn@latest add <component>
```

## Where to Look

- Check [`package.json`](package.json) for scripts and commands.
- Shared helpers: [`lib/utils.ts`](lib/utils.ts)

## Toast notifications (Sonner)

Use `sonner` for app-level, transient notifications instead of inline global banners. Import with:

```ts
import { toast } from "sonner"
```

Examples:

- `toast("Event has been created")`
- `toast.success("Event has been created")`
- `toast.info("Be at the area 10 minutes before the event time")`
- `toast.warning("Event start time cannot be earlier than 8am")`
- `toast.error("Event has not been created")`
-
```ts
toast.promise(
	() =>
		new Promise((resolve) =>
			setTimeout(() => resolve({ name: "Event" }), 2000)
		),
	{
		loading: "Loading...",
		success: (data) => `${data.name} has been created`,
		error: "Error",
	}
)
```

Guidance: use toasts for app-level success/error/info messages. Keep field-level validation messages inline next to inputs.
