import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, Settings, Save } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function AdminUsersSettingsPage() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [settingsMap, setSettingsMap] = useState({});
  const [settingsRows, setSettingsRows] = useState([]);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Developer',
    expertise: '',
  });

  const loadAdminData = async () => {
    try {
      const [uRes, sRes] = await Promise.all([api.get('/api/users'), api.get('/api/settings')]);
      setUsers(uRes.data);
      setSettingsRows(sRes.data);
      const map = {};
      sRes.data.forEach((r) => {
        map[r.setting_key] = r.setting_value;
      });
      setSettingsMap(map);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/users', newUser);
      addToast('User created in PostgreSQL.', 'success');
      setNewUser({ name: '', email: '', password: '', role: 'Developer', expertise: '' });
      loadAdminData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const toggleUserActive = async (u) => {
    try {
      await api.put(`/api/users/${u.id}`, { is_active: !u.is_active });
      addToast(`${u.name} ${u.is_active ? 'deactivated' : 'activated'}.`, 'success');
      loadAdminData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const changeUserRole = async (u, role) => {
    try {
      await api.put(`/api/users/${u.id}`, { role });
      addToast(`Updated ${u.name}'s role to ${role}.`, 'success');
      loadAdminData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/settings', { settings: settingsMap });
      addToast('System settings saved.', 'success');
      loadAdminData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-blue-600" /> Admin User Management & System Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Create, edit, and deactivate user accounts across all 4 roles, and configure global system policies.
        </p>
      </div>

      {/* Create User */}
      <form
        onSubmit={handleCreateUser}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
      >
        <h3 className="text-sm font-bold flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-blue-600" /> Create User Account
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            placeholder="Full Name"
            value={newUser.name}
            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Password (min 6)"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <select
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="Admin">Admin</option>
            <option value="Project Manager">Project Manager</option>
            <option value="Developer">Developer</option>
            <option value="Tester">Tester</option>
          </select>
          <input
            placeholder="Expertise (optional)"
            value={newUser.expertise}
            onChange={(e) => setNewUser({ ...newUser, expertise: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
          Create User
        </button>
      </form>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Expertise</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold">{u.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => changeUserRole(u, e.target.value)}
                      className="px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Project Manager">Project Manager</option>
                      <option value="Developer">Developer</option>
                      <option value="Tester">Tester</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.expertise || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        u.is_active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                          : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleUserActive(u)}
                      className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Settings */}
      <form
        onSubmit={saveSettings}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Settings className="w-4 h-4 text-blue-600" /> System Configuration
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          {settingsRows.map((row) => (
            <div key={row.setting_key} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <label className="text-xs font-bold block">{row.setting_key}</label>
              <p className="text-[11px] text-slate-500">{row.description}</p>
              <input
                value={settingsMap[row.setting_key] ?? ''}
                onChange={(e) => setSettingsMap({ ...settingsMap, [row.setting_key]: e.target.value })}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          ))}
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" /> Save Settings
        </button>
      </form>
    </div>
  );
}
