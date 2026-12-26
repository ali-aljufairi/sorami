import AsyncStorage from "@react-native-async-storage/async-storage"
import { useAuth } from "@clerk/expo"
import { useSyncExternalStore } from "react"
import type { ZodType } from "zod"

const prefix = "sorami:study:v2:"
const values = new Map<string, string>()
const listeners = new Set<() => void>()

export async function loadPreferences() {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix))
  for (const [key, value] of await AsyncStorage.multiGet(keys)) {
    if (value !== null && !values.has(key)) values.set(key, value)
  }
}

const id = (owner: string, name: string) => prefix + owner + ":" + name

function parse<T>(value: string | undefined, schema: ZodType<T>): T | undefined {
  if (!value) return
  try {
    return schema.safeParse(JSON.parse(value)).data
  } catch {
    return
  }
}

function subscribe(update: () => void) {
  listeners.add(update)
  return () => {
    listeners.delete(update)
  }
}

export function readPreference<T>(owner: string, name: string, schema: ZodType<T>) {
  return parse(values.get(id(owner, name)), schema)
}

export function writePreference<T>(owner: string, name: string, data: T) {
  const key = id(owner, name)
  const value = JSON.stringify(data)
  values.set(key, value)
  AsyncStorage.setItem(key, value).catch(() => {})
  for (const update of listeners) update()
}

export function removePreference(owner: string, name: string) {
  const key = id(owner, name)
  values.delete(key)
  AsyncStorage.removeItem(key).catch(() => {})
  for (const update of listeners) update()
}

export function usePreference<T>(name: string, schema: ZodType<T>, fallback: T, visitorKey?: string) {
  const { userId } = useAuth()
  const owner = userId ?? visitorKey
  const raw = useSyncExternalStore(subscribe, () => (owner ? values.get(id(owner, name)) : undefined))
  const value = parse(raw, schema) ?? fallback
  return [value, (data: T) => (owner ? writePreference(owner, name, data) : undefined)] as const
}

export function useDevicePreference<T>(name: string, schema: ZodType<T>, fallback: T) {
  const raw = useSyncExternalStore(subscribe, () => values.get(id("device", name)))
  return [parse(raw, schema) ?? fallback, (data: T) => writePreference("device", name, data)] as const
}
