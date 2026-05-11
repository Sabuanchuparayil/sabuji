import { permanentRedirect } from "next/navigation";

export default function SigninRedirect() {
  permanentRedirect("/auth/login");
}
