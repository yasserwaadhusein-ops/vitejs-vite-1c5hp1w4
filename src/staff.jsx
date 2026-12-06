
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function Staff({ organization, session }) {
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('staff');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  const styles = {
    panel: {
      background: '#172722',
      border: '1px solid #29483C',
      borderRadius: 16,
      padding: 18,
      marginBottom: 16,
      color: '#fff'
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: 13,
      marginTop: 8,
      marginBottom: 12,
      borderRadius: 10,
      border: '1px solid #426354',
      background: '#10201A',
      color: '#fff',
      fontSize: 15
    },
    button: {
      width: '100%',
      padding: 14,
      border: 0,
      borderRadius: 10,
      background: '#42D6A0',
      color: '#10251C',
      fontWeight: 'bold',
      fontSize: 15
    },
    muted: { color: '#A8BDB2', fontSize: 13 },
    member: {
      padding: 13,
      borderRadius: 10,
      background: '#20382E',
      marginTop: 10,
      overflowWrap: 'anywhere'
    }
  };

  async function loadMembers() {
    if (!organization?.id) return;

    const { data, error } = await supabase
      .from('organization_members')
      .select('id,user_id,role,created_at')
      .eq('organization_id', organization.id)
      .order('created_at', { ascending: true });

    if (error) {
      setError(true);
      setMessage(error.message);
      return;
    }

    setMembers(data || []);
  }

  useEffect(() => {
    loadMembers();
  }, [organization?.id]);

  async function addMember(e) {
    e.preventDefault();
    setMessage('');

    if (!email.trim()) {
      setError(true);
      setMessage('يرجى إدخال البريد الإلكتروني');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.rpc(
      'add_organization_member_by_email',
      {
        p_org_id: organization.id,
        p_email: email.trim(),
        p_role: role
      }
    );

    setLoading(false);

    if (error) {
      setError(true);
      setMessage(error.message);
      return;
    }

    if (data?.success === false) {
      setError(true);
      setMessage(data.message || 'تعذرت إضافة العضو');
      return;
    }

    setError(false);
    setMessage(data?.message || 'تمت إضافة العضو بنجاح');
    setEmail('');
    await loadMembers();
  }

  return (
    <div dir="rtl" style={{ color: '#fff' }}>
      <div style={styles.panel}>
        <h2 style={{ marginTop: 0 }}>فريق العمل</h2>
        <p style={styles.muted}>
          أضف الموظفين إلى مؤسستك باستخدام بريدهم الإلكتروني.
        </p>

        <form onSubmit={addMember}>
          <label>البريد الإلكتروني للموظف</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            style={styles.input}
            required
          />

          <label>صلاحية الموظف</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            style={styles.input}
          >
            <option value="staff">موظف</option>
            <option value="admin">مدير</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            style={{ ...styles.button, opacity: loading ? 0.6 : 1 }}
          >
            {loading ? 'جارٍ الإضافة...' : 'إضافة عضو للفريق'}
          </button>
        </form>

        {message && (
          <p style={{ color: error ? '#FF8585' : '#42D6A0' }}>
            {message}
          </p>
        )}
      </div>

      <div style={styles.panel}>
        <h3>أعضاء المؤسسة ({members.length})</h3>

        {members.length === 0 ? (
          <p style={styles.muted}>لا يوجد أعضاء حالياً.</p>
        ) : (
          members.map((member) => (
            <div key={member.id} style={styles.member}>
              <div style={{ fontWeight: 'bold' }}>
                {member.role === 'owner'
                  ? 'مالك المؤسسة'
                  : member.role === 'admin'
                  ? 'مدير'
                  : 'موظف'}
              </div>
              <div style={styles.muted}>
                رقم الحساب: {member.user_id}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
