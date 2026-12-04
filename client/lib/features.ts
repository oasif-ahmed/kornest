import { useNavVisibility } from "./navVisibility";

export function useFeatures() {
  const { isNavRouteVisible, isLoading } = useNavVisibility();

  const hideMeetings = !isNavRouteVisible("/meetings");

  return { hideMeetings, isLoading };
}
