import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Avatar, EmptyState, Loader } from '@/components/ui';
import { spacing, type ThemeColors } from '@/constants/theme';
import { useConversations } from '@/hooks/useChat';
import { shortTime } from '@/lib/time';
import type { Conversation } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

function ConversationRow({ conversation, userId }: { conversation: Conversation; userId: string }) {
  const styles = useStyles(makeStyles);
  const other = conversation.buyer_id === userId ? conversation.seller : conversation.buyer;
  const name = other?.full_name || 'Student';

  return (
    <Pressable
      onPress={() => router.push(`/chat/${conversation.id}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Avatar name={name} size={50} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.rowTop}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.time}>{shortTime(conversation.last_message_at)}</Text>
        </View>
        <Text style={styles.listing} numberOfLines={1}>
          {conversation.listing?.title ?? 'Listing removed'}
        </Text>
        <Text style={styles.preview} numberOfLines={1}>
          {conversation.last_message ?? 'No messages yet'}
        </Text>
      </View>
    </Pressable>
  );
}

export default function MessagesScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { userId } = useAuth();
  const { data, isLoading, isRefetching, refetch } = useConversations();

  if (isLoading || !userId) return <Loader />;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={data ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ConversationRow conversation={item} userId={userId} />}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
      }
      ListEmptyComponent={
        <EmptyState
          icon="chatbubbles-outline"
          title="No messages yet"
          subtitle="Message a seller from a listing to start a chat."
        />
      }
    />
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: {
      flexGrow: 1,
      paddingVertical: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    row: {
      flexDirection: 'row',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
    name: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
    time: { fontSize: 12, color: colors.muted },
    listing: { fontSize: 13, color: colors.primary, fontWeight: '600' },
    preview: { fontSize: 14, color: colors.muted },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: 82 },
  });
