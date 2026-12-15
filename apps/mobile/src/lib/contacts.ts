import { isGhanaPhone } from '@orida/shared'
import { requireOptionalNativeModule } from 'expo'

/**
 * Opens the system contact picker and returns the best phone number for the chosen
 * contact: the first Ghana number if there is one, otherwise the first number.
 * Returns null when the user cancels or the contact has no phone number.
 *
 * `expo-contacts` is a native module, so it is loaded on demand. Importing it at the top
 * level would crash any screen that uses this file on a build that predates the module.
 * Throws when the module is missing from the running build. The check happens before the
 * module is loaded, so a build without it fails cleanly instead of crashing on import.
 */
export function contactsPickerAvailable(): boolean {
  return requireOptionalNativeModule('ExpoContactsNext') != null
}

export async function pickContactPhone(): Promise<string | null> {
  if (!contactsPickerAvailable()) {
    throw new Error('Contacts need a rebuilt app')
  }
  const { Contact, ContactField } = await import('expo-contacts')
  const contact = await Contact.presentPicker()
  if (!contact) return null
  const details = await contact.getDetails([ContactField.PHONES])
  const numbers = (details.phones ?? []).flatMap((phone) => (phone.number ? [phone.number] : []))
  return numbers.find((number) => isGhanaPhone(number)) ?? numbers[0] ?? null
}
