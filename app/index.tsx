import { Redirect } from "expo-router";
import { useData } from "../src/services/store";
export default function Index() {
  const data = useData();
  return <Redirect href={data.onboarded ? "/home" : data.trial ? "/trial" : "/onboarding"} />;
}
