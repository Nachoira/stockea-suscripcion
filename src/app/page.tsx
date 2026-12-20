import { redirect } from "next/navigation";

// El sistema es solo de gestión: la página principal lleva al panel
export default function HomePage() { redirect("/admin"); }
