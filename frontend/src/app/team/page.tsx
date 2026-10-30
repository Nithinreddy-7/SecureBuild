'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { TeamMember } from '@/lib/types';
import { 
  Users2, 
  UserPlus, 
  ShieldCheck, 
  Shield, 
  Key, 
  MoreVertical, 
  Trash2, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  X,
  Mail,
  UserCheck
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';
import { formatDate } from '@/lib/utils';

export default function TeamPage() {
  const { showToast, user: currentUser } = useApp();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite Modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('developer');
  const [inviting, setInviting] = useState(false);

  const loadTeam = async () => {
    setLoading(true);
    try {
      const data = await api.getTeamMembers();
      setMembers(data);
    } catch (e) {
      console.error(e);
      showToast('Failed to load team roster', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeam();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName || !inviteEmail) return;

    setInviting(true);
    try {
      await api.inviteMember({
        name: inviteName,
        email: inviteEmail,
        role: inviteRole
      });
      showToast(`✓ Invitation sent to ${inviteEmail}`, 'success');
      setIsInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      await loadTeam();
    } catch (e: any) {
      showToast(e.message || 'Failed to send invitation', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      await api.updateMemberRole(memberId, newRole);
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: newRole } : m));
      showToast('✓ Role updated successfully', 'success');
    } catch (e) {
      showToast('Failed to update member role', 'error');
    }
  };

  const handleRemove = async (member: TeamMember) => {
    if (member.role === 'owner') {
      showToast('Cannot delete organization owner', 'warning');
      return;
    }

    if (!confirm(`Are you sure you want to revoke access for ${member.name} (${member.email})?`)) {
      return;
    }

    try {
      await api.removeMember(member.id);
      setMembers(prev => prev.filter(m => m.id !== member.id));
      showToast(`Revoked access for ${member.name}`, 'info');
    } catch (e) {
      showToast('Failed to remove team member', 'error');
    }
  };

  const roleColors: Record<string, string> = {
    owner: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    admin: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    security_engineer: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    developer: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    viewer: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Users2 className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Team & Role-Based Access Control (RBAC)
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
              {members.length} Members Active
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage organization members, assign granular security roles, enforce 2FA mandates, and audit privilege delegations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsInviteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Invite Member
          </button>
          <button
            onClick={loadTeam}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Role Breakdown Stat Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { role: 'Owner', count: members.filter(m => m.role === 'owner').length, desc: 'Full authority' },
          { role: 'Admin', count: members.filter(m => m.role === 'admin').length, desc: 'Org management' },
          { role: 'SecOps', count: members.filter(m => m.role === 'security_engineer').length, desc: 'Policy & scans' },
          { role: 'Developer', count: members.filter(m => m.role === 'developer').length, desc: 'CI/CD & fixes' },
          { role: 'Viewer', count: members.filter(m => m.role === 'viewer').length, desc: 'Read-only audit' },
        ].map((stat, i) => (
          <div key={i} className="p-3 rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 shadow-2xs">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">{stat.role}</span>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
              {stat.count}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">{stat.desc}</span>
          </div>
        ))}
      </div>

      {/* Members Table */}
      <div className="rounded-xl bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-mono font-bold text-slate-500 tracking-wider">
              <tr>
                <th className="py-3 px-4">Member Name</th>
                <th className="py-3 px-4">Email Address</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">2FA Enforced</th>
                <th className="py-3 px-4">Joined Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {members.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-bold text-[10px] text-slate-700 dark:text-slate-300">
                        {member.avatar || member.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {member.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {member.email}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={member.role}
                      disabled={member.role === 'owner'}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      className={`text-xs rounded-md px-2 py-1 font-mono font-semibold border focus:outline-hidden ${roleColors[member.role] || 'bg-slate-100'}`}
                    >
                      <option value="owner" disabled>OWNER</option>
                      <option value="admin">ADMIN</option>
                      <option value="security_engineer">SECURITY ENGINEER</option>
                      <option value="developer">DEVELOPER</option>
                      <option value="viewer">VIEWER</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-500">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{member.two_factor_enabled ? 'Enforced' : 'Active'}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                    {formatDate(member.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {member.role !== 'owner' && (
                      <button
                        onClick={() => handleRemove(member)}
                        className="p-1 rounded text-slate-400 hover:text-red-500 transition-colors"
                        title="Revoke access"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Member Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-[#0B0F19] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                  Invite Team Member
                </h3>
              </div>
              <button
                onClick={() => setIsInviteOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleInvite}>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jordan Hayes"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Corporate Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="jordan.hayes@company.io"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    RBAC Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-emerald-500"
                  >
                    <option value="admin">Admin — Full workspace management</option>
                    <option value="security_engineer">Security Engineer — Policy, scanner & gate authority</option>
                    <option value="developer">Developer — Read scans, trigger runs & remediate</option>
                    <option value="viewer">Viewer — Read-only compliance auditor</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-emerald-500 hover:bg-emerald-600 text-white transition-colors disabled:opacity-50 shadow-xs"
                >
                  {inviting ? 'Sending Invite...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
