# Dev Connect - Design Guidelines

This document outlines the core design principles, styling architecture, and UI/UX best practices for the **Dev Connect** (Tasks System V2) project. It is intended to serve as the reference for anyone (and any AI) developing or extending features in this application, specifically establishing the "design skill" required to maintain a premium and cohesive experience.

## 1. Design Philosophy

- **Premium & Modern Aesthetics**: The application must wow users with a sleek, premium look. Avoid generic defaults. Use curated, harmonious color palettes, sophisticated typography, and smooth glassmorphism effects where appropriate.
- **Dynamic Interactions**: The interface should feel responsive and alive. Rely on hover effects, active states, and micro-animations (e.g., via Framer Motion) to provide immediate tactile feedback.
- **Dark Mode First / Theming**: The app natively supports both light and dark modes through CSS variables. Always test designs in both contexts, ensuring contrast and readability.

## 2. Tech Stack & UI Tooling

- **Primary Styling**: TailwindCSS v3. All styling is utility-first.
- **Component Primitives**: Radix UI is used for accessible, unstyled UI primitives.
- **Icons**: Lucide React for consistent, crisp iconography.
- **Animations**: Framer Motion for complex layout transitions and micro-animations. Tailwind utilities for simple transitions (e.g., `transition-all duration-300`).
- **Data Visualization**: Recharts for responsive, customizable charts.

## 3. Styling & Theming System

### Theme Configuration
Theme tokens (colors, border radii, etc.) are controlled via HSL CSS variables defined in `client/global.css`.
To add or modify colors:
1. Update the CSS variables in `client/global.css`.
2. Extend the `tailwind.config.ts` if adding entirely new semantic tokens.

### The `cn` Utility
Always use the `cn()` utility (combining `clsx` and `tailwind-merge`) when applying conditional classes or passing custom `className` props to components.

```tsx
import { cn } from "@/lib/utils";

// Example Usage
<div className={cn("base-classes bg-primary", { "opacity-50": isDisabled }, props.className)}>
  Content
</div>
```

### Pre-built UI Components
The `client/components/ui/` directory contains standard UI building blocks (Buttons, Dialogs, Inputs, etc.).
- **Rule**: Always use these pre-built components instead of recreating them with ad-hoc Tailwind classes to maintain a unified design language.
- When creating a new reusable pattern, consider abstracting it into this UI library.

## 4. Layout & Responsiveness

- **Mobile-First Approach**: Always design with smaller screens in mind first. Utilize Tailwind's responsive breakpoints (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`).
- **Responsive Hooks**: Use custom hooks like `use-mobile` to programmatically adjust layouts or render different components when CSS alone is insufficient.
- **Core Layout Structure**: Leverage the existing `layout/` components (e.g., Sidebar, Header) for app-shell consistency. Ensure new pages seamlessly integrate with this shell.

## 5. Interaction & Feedback

- **Toaster Notifications**: Use Sonner/Toaster for all non-blocking user feedback (success, error, loading states). Do not use native alerts.
- **Loading States**: Use skeleton loaders for components that fetch data. Provide visual feedback immediately upon user action (e.g., disabling a button and showing a spinner during submission).

## 6. Development Workflow & SEO Best Practices

- **Semantic HTML**: Always use appropriate HTML5 semantic tags (`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`).
- **Accessibility**: Ensure all interactive elements have sufficient contrast, clear focus states (`focus-visible:ring`), and appropriate ARIA attributes (handled mostly by Radix UI).
- **Unique IDs**: For critical interactive elements or testing targets, ensure descriptive and unique IDs are applied.

By adhering to these guidelines, we ensure that Dev Connect remains a cohesive, professional, and visually stunning collaboration platform.
