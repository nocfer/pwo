import { createMMKV } from 'react-native-mmkv'

export const storage = createMMKV({ id: 'pwo' })

// Keys earlier builds wrote; nothing reads them now.
for (const key of [
  'pwo:workout:sync-queue',
  'pwo:data:sync-queue',
  'pwo:workout:session-id'
])
  storage.remove(key)
