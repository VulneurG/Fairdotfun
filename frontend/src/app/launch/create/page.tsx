import { CreateLaunchForm } from "@/components/CreateLaunchForm";

export const metadata = {
  title: "Create Launch – fair.fun",
};

export default function CreateLaunchPage() {
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Create a Launch</h1>
        <p className="mt-2 text-gray-400">
          Set your fundraising target and duration. Your token will be minted
          and distributed once the target is reached.
        </p>
      </div>
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">
        <CreateLaunchForm />
      </div>
    </div>
  );
}
