// Repository: the four demo accounts. They have no auth_user_id, so the normal sign-in never accepts them.

export const DEMO_ACCOUNTS = {
  admin: { email: "s9990001@rmit.edu.vn", role: "admin", dept: null },
  tech: { email: "s9990002@rmit.edu.vn", role: "manager", dept: "tech" },
  hr: { email: "s9990003@rmit.edu.vn", role: "manager", dept: "hr" },
  marcom: { email: "s9990004@rmit.edu.vn", role: "manager", dept: "marcom" },
};

export const demoRepository = (sql) => ({
  /** Decisions and bookings point at the person who made them, so the account must exist in the database. */
  create: ({ email, role, dept }) =>
    sql("INSERT INTO niw_private.app_user(email, role, department_id) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING", [email, role, dept]),

  async find({ email }) {
    const [row] = await sql(
      "SELECT id, email AS name, role, department_id AS dept FROM niw_private.app_user WHERE email = $1 AND active AND auth_user_id IS NULL",
      [email],
    );
    return row;
  },
});
