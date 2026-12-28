import { collection, orderBy, query } from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS, type ShiftTypeDoc } from "../types";
import { DEFAULT_SHIFTS, type ShiftType } from "../../utils/shift";
import { useCollection } from "./useCollection";

export function useShiftTypes(): { types: ShiftType[]; saved: boolean } {
  const { data } = useCollection<ShiftTypeDoc>(() => query(collection(db, COLLECTIONS.shiftTypes), orderBy("order")), []);
  return { types: data.length ? data : DEFAULT_SHIFTS, saved: data.length > 0 };
}
