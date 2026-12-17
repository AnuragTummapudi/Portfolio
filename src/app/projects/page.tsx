import { Projects } from "@/components/work";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="subpage">
      <Projects archive />
    </div>
  );
}
