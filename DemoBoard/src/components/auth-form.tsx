"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup } from "@/app/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isLogin = mode === "login";
  const [state, action, pending] = useActionState(isLogin ? login : signup, undefined);

  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">{isLogin ? "로그인" : "회원가입"}</CardTitle>
        <CardDescription>
          {isLogin ? "아이디와 비밀번호를 입력하세요." : "사용할 아이디와 비밀번호를 입력하세요."}
        </CardDescription>
      </CardHeader>
      <form action={action}>
        <CardContent className="flex flex-col gap-4">
          {state?.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="username">아이디</Label>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              defaultValue={state?.username}
              placeholder={isLogin ? undefined : "영문, 숫자, _ 4~20자"}
              required
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">비밀번호</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder={isLogin ? undefined : "6자 이상"}
              required
            />
          </div>
        </CardContent>
        <CardFooter className="mt-6 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "처리 중..." : isLogin ? "로그인" : "가입하기"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {isLogin ? "아직 계정이 없으신가요? " : "이미 계정이 있으신가요? "}
            <Link href={isLogin ? "/signup" : "/login"} className="font-medium text-foreground underline underline-offset-4">
              {isLogin ? "회원가입" : "로그인"}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
