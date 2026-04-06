import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { compare } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // 获取 Supabase URL 和匿名访问密钥
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    if (req.headers.get("Content-Type") !== "application/json") {
      return new Response(
        JSON.stringify({ error: "Content-Type must be application/json" }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    const { username, password, action } = await req.json();

    if (!username || !password) {
      return new Response(
        JSON.stringify({ error: "Username and password are required" }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    if (action === "login") {
      // 查找用户
      const { data: users, error } = await supabase
        .from("users")
        .select("id, username, password_hash, role")
        .eq("username", username)
        .limit(1);

      if (error) {
        console.error("Database error during login:", error);
        return new Response(
          JSON.stringify({ error: "Database error occurred" }),
          { 
            status: 500, 
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      if (!users || users.length === 0) {
        // 即使用户不存在也返回相同错误，以防止用户名枚举攻击
        await compare(password, "$2b$10$l9Bg83mGFu3t9ZWf0a1DROnaW6GWH8GJw4bgBQ27b9bbqhOAwvKeW"); // dummy hash
        return new Response(
          JSON.stringify({ error: "Invalid credentials" }),
          { 
            status: 401, 
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      const user = users[0];

      // 验证密码
      const isValidPassword = await compare(password, user.password_hash);

      if (!isValidPassword) {
        return new Response(
          JSON.stringify({ error: "Invalid credentials" }),
          { 
            status: 401, 
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      // 返回用户信息（不含密码）
      return new Response(
        JSON.stringify({ 
          success: true,
          user: { 
            id: user.id,
            username: user.username,
            role: user.role
          }
        }),
        { 
          status: 200, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    } else {
      return new Response(
        JSON.stringify({ error: "Invalid action" }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
  } catch (e) {
    console.error("Login function error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});