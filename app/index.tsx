import { Redirect } from "expo-router";
import { useData } from "../src/services/store";
export default function Index() {
  return <Redirect href={useData().onboarded ? "/home" : "/onboarding"} />;
}
