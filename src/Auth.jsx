
import { useState } from "react";
import { supabase } from "./supabase";

export default function Auth() {
  const [mode, setMode] = useState("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name }
          }
        });
        if (error) throw error;

        setMessage("تم إنشاء الحساب. تحقق من بريدك الإلكتروني إذا طُلب منك ذلك.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (error) throw error;

        setMessage("تم تسجيل الدخول بنجاح.");
      }
    } catch (error) {
      setMessage(error.message || "حدث خطأ، حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#101C19",
      color: "#fff",
      padding: 20,
      fontFamily: "Arial"
    }}>
      <form onSubmit={handleSubmit} style={{
        width: "100%",
        maxWidth: 420,
        padding: 28,
        border: "1px solid #285443",
        borderRadius: 20,
        background: "#172722",
        boxSizing: "border-box"
      }}>
        <h1 style={{ color: "#42D6A0", textAlign: "center" }}>
          TRADE FLOW
        </h1>
        <p style={{ textAlign: "center", color: "#b7c9c1" }}>
          إدارة تجارتك بذكاء
        </p>

        <h2>{mode === "signup" ? "إنشاء حساب جديد" : "تسجيل الدخول"}</h2>

        {mode === "signup" && (
          <input
            required
            placeholder="الاسم الكامل"
            value={name}
            onChange={e => setName(e.target.value)}
            style={inputStyle}
          />
        )}

        <input
          required
          type="email"
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={e => setEmail(e.target.value)}
          style={inputStyle}
        />

        <input
          required
          type="password"
          minLength={6}
          placeholder="كلمة المرور (6 أحرف على الأقل)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          style={inputStyle}
        />

        <button disabled={loading} style={buttonStyle}>
          {loading ? "يرجى الانتظار..." :
            mode === "signup" ? "إنشاء الحساب" : "دخول"}
        </button>

        {message && (
          <p style={{ color: "#42D6A0", lineHeight: 1.7 }}>
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signup" ? "login" : "signup");
            setMessage("");
          }}
          style={{
            ...buttonStyle,
            background: "transparent",
            border: "1px solid #42D6A0",
            color: "#42D6A0",
            marginTop: 12
          }}
        >
          {mode === "signup" ? "لدي حساب — تسجيل الدخول" : "إنشاء حساب جديد"}
        </button>
      </form>
    </main>
  );
}

const inputStyle = {
  width: "100%",
  padding: 14,
  margin: "9px 0",
  borderRadius: 9,
  border: "1px solid #426457",
  background: "#101C19",
  color: "white",
  boxSizing: "border-box",
  fontSize: 15
};

const buttonStyle = {
  width: "100%",
  padding: 14,
  marginTop: 15,
  border: 0,
  borderRadius: 9,
  background: "#42D6A0",
  color: "#10251D",
  fontWeight: "bold",
  fontSize: 16,
  cursor: "pointer"
};
