import { useEffect, useState, type FormEvent } from "react";
import * as api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { Banner } from "../ui/banner";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

type Mode = "login" | "register";

export function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const isRegister = mode === "register";

  useEffect(() => {
    api
      .getAuthProviders()
      .then((providers) => setGoogleEnabled(providers.google))
      .catch(() => setGoogleEnabled(false));
    if (new URLSearchParams(window.location.search).get("auth") === "error") {
      setError("Google sign-in could not be completed. Please try again.");
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (isRegister) {
        await register({ email, password, full_name: fullName });
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(String((err as Error).message ?? err));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-5 p-6">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              DashCraft <span className="text-primary">AI</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              {isRegister ? "Create your account." : "Sign in to your workspace."}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-3">
            {isRegister && (
              <div className="space-y-1">
                <Label htmlFor="full_name">Name</Label>
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
            </div>

            {error && <Banner variant="error">{error}</Banner>}

            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
            </Button>
          </form>

          {googleEnabled && (
            <>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  window.location.href = api.googleLoginUrl("/");
                }}
              >
                Continue with Google
              </Button>
            </>
          )}

          <button
            type="button"
            onClick={switchMode}
            className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
          >
            {isRegister ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
