import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LoginCard from "@/components/ui/login-card";
import { cn } from "@/lib/utils";

type AdminAuthScreenProps = {
  handleLogin: (event: FormEvent) => void;
  username: string;
  setUsername: Dispatch<SetStateAction<string>>;
  password: string;
  setPassword: Dispatch<SetStateAction<string>>;
  loginError: string;
  setLoginError: Dispatch<SetStateAction<string>>;
};

const AdminAuthScreen = ({
  handleLogin,
  username,
  setUsername,
  password,
  setPassword,
  loginError,
  setLoginError,
}: AdminAuthScreenProps) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <LoginCard>
      <div className="flex flex-col items-center gap-3">
        <img
          src="/logo.png"
          alt="Marble UTG"
          className="h-14 w-auto max-w-[220px] object-contain"
          decoding="async"
        />
        <h2 className="text-center text-2xl font-bold text-foreground">
          Sign in
        </h2>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleLogin}>
        <div className="space-y-2">
          <Label htmlFor="admin-login-username">Username</Label>
          <Input
            id="admin-login-username"
            value={username}
            onChange={(event) => {
              setLoginError("");
              setUsername(event.target.value);
            }}
            autoComplete="username"
            placeholder="Username"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-login-password">Password</Label>
          <div className="relative">
            <Input
              id="admin-login-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setLoginError("");
                setPassword(event.target.value);
              }}
              autoComplete="current-password"
              placeholder="Password"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((open) => !open)}
              className={cn(
                "absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              )}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden />
              ) : (
                <Eye className="h-4 w-4" aria-hidden />
              )}
            </button>
          </div>
        </div>
        {loginError ? (
          <p className="text-sm font-semibold text-destructive">
            {loginError}
          </p>
        ) : null}
        <Button
          type="submit"
          className="w-full bg-election-navy text-white hover:bg-election-navy/90"
        >
          Login
        </Button>
      </form>
    </LoginCard>
  );
};

export default AdminAuthScreen;
