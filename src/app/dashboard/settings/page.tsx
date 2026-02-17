export default function SettingsPage() {
  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Settings</h1>
      <div className="bg-white rounded-lg shadow p-6 space-y-4">
        <p className="text-gray-600">Account and app settings can be configured here.</p>
        <div className="pt-4 border-t border-gray-200">
          <h2 className="text-lg font-medium text-gray-900 mb-2">Profile</h2>
          <p className="text-sm text-gray-500">Update your name, email, and password from your account.</p>
        </div>
        <div className="pt-4 border-t border-gray-200">
          <h2 className="text-lg font-medium text-gray-900 mb-2">Integrations</h2>
          <p className="text-sm text-gray-500">Connect Facebook, Instagram, Twitter, TikTok, and Google from the client detail page.</p>
        </div>
      </div>
    </div>
  );
}
