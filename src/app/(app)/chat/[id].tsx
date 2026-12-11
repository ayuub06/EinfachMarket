import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import {
  markConversationRead,
  useConversation,
  useMessages,
  useRespondOffer,
  useSendMessage,
  useSendOffer,
} from '@/hooks/useChat';
import { CURRENCY, formatPrice } from '@/lib/config';
import { errorText, notify } from '@/lib/dialog';
import type { Message } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

function timeOf(message: Message) {
  return new Date(message.created_at).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Bubble({ message, mine }: { message: Message; mine: boolean }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
      <Text style={[styles.bubbleText, mine && { color: '#FFFFFF' }]}>{message.body}</Text>
      <Text style={[styles.bubbleTime, mine && { color: 'rgba(255, 255, 255, 0.75)' }]}>
        {timeOf(message)}
      </Text>
    </View>
  );
}

/** A price offer: the seller can answer it, the buyer can buy once it is accepted. */
function OfferCard({
  message,
  mine,
  canRespond,
  canBuy,
  busy,
  onRespond,
  onBuy,
}: {
  message: Message;
  mine: boolean;
  canRespond: boolean;
  canBuy: boolean;
  busy: boolean;
  onRespond: (accept: boolean) => void;
  onBuy: () => void;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const status = message.offer_status ?? 'pending';
  const statusColor =
    status === 'accepted' ? colors.success : status === 'declined' ? colors.danger : colors.accent;
  const statusLabel =
    status === 'accepted' ? 'Accepted' : status === 'declined' ? 'Declined' : 'Waiting for an answer';

  return (
    <View style={[styles.offer, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
      <View style={styles.offerHead}>
        <Ionicons name="pricetag" size={15} color={colors.primary} />
        <Text style={styles.offerLabel}>{mine ? 'Your offer' : 'Offer'}</Text>
        <Text style={styles.offerTime}>{timeOf(message)}</Text>
      </View>
      <Text style={styles.offerAmount}>{formatPrice(message.offer_amount ?? 0)}</Text>
      <Text style={[styles.offerStatus, { color: statusColor }]}>{statusLabel}</Text>

      {canRespond && status === 'pending' ? (
        <View style={styles.offerActions}>
          <View style={{ flex: 1 }}>
            <Button title="Decline" variant="outline" disabled={busy} onPress={() => onRespond(false)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Accept" loading={busy} onPress={() => onRespond(true)} />
          </View>
        </View>
      ) : null}

      {canBuy && status === 'accepted' ? (
        <Button title="Buy at this price" icon="bag-handle-outline" onPress={onBuy} />
      ) : null}
    </View>
  );
}

export default function ChatScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const insets = useSafeAreaInsets();

  const { data: conversation } = useConversation(id);
  const { data: messages = [], isLoading } = useMessages(id);
  const sendMessage = useSendMessage(id);
  const sendOffer = useSendOffer(id);
  const respondOffer = useRespondOffer(id);

  const [text, setText] = useState('');
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerText, setOfferText] = useState('');

  // The list is drawn bottom-up, so it needs the newest message first.
  const newestFirst = useMemo(() => [...messages].reverse(), [messages]);

  // Mark incoming messages as read whenever the chat is open and something arrives.
  useEffect(() => {
    markConversationRead(id);
  }, [id, messages.length]);

  const isBuyer = !!conversation && conversation.buyer_id === userId;
  const other = isBuyer ? conversation?.seller : conversation?.buyer;
  const listing = conversation?.listing;
  const canOffer = isBuyer && listing?.status === 'active';

  function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    sendMessage.mutate(body, {
      onError: (e) => {
        setText(body); // give the text back so nothing is lost
        notify('Message not sent', errorText(e));
      },
    });
  }

  function submitOffer() {
    const amount = Number(offerText.replace(',', '.'));
    if (offerText.trim() === '' || Number.isNaN(amount) || amount < 0) {
      notify('Invalid amount', 'Enter the price you want to offer.');
      return;
    }
    sendOffer.mutate(amount, {
      onSuccess: () => {
        setOfferText('');
        setOfferOpen(false);
      },
      onError: (e) => notify('Offer not sent', errorText(e)),
    });
  }

  function respond(messageId: string, accept: boolean) {
    respondOffer.mutate(
      { messageId, accept },
      { onError: (e) => notify('Could not answer the offer', errorText(e)) },
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: other?.full_name || 'Chat' }} />

      {listing ? (
        <Pressable style={styles.listingBar} onPress={() => router.push(`/listing/${listing.id}`)}>
          <Ionicons name="pricetag" size={16} color={colors.primary} />
          <Text style={styles.listingTitle} numberOfLines={1}>
            {listing.title}
          </Text>
          <Text style={styles.listingPrice}>{formatPrice(listing.price)}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>
      ) : null}

      {isLoading ? (
        <Loader />
      ) : messages.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title="Say hello"
            subtitle="Ask if the item is still available, or suggest a place to meet on campus."
          />
        </View>
      ) : (
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.sender_id === userId;
            return item.kind === 'offer' ? (
              <OfferCard
                message={item}
                mine={mine}
                canRespond={!isBuyer}
                canBuy={isBuyer && listing?.status === 'active'}
                busy={respondOffer.isPending}
                onRespond={(accept) => respond(item.id, accept)}
                onBuy={() => listing && router.push(`/checkout/${listing.id}`)}
              />
            ) : (
              <Bubble message={item} mine={mine} />
            );
          }}
        />
      )}

      {offerOpen ? (
        <View style={styles.offerBar}>
          <TextInput
            value={offerText}
            onChangeText={setOfferText}
            placeholder={`Your offer (${CURRENCY})`}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            style={[styles.input, { flex: 1 }]}
            autoFocus
            onSubmitEditing={submitOffer}
          />
          <Button title="Send offer" onPress={submitOffer} loading={sendOffer.isPending} />
        </View>
      ) : null}

      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        {canOffer ? (
          <Pressable
            onPress={() => setOfferOpen((open) => !open)}
            style={[styles.roundButton, styles.offerToggle, offerOpen && styles.offerToggleOn]}
          >
            <Ionicons
              name={offerOpen ? 'close' : 'pricetag-outline'}
              size={18}
              color={offerOpen ? '#FFFFFF' : colors.primary}
            />
          </Pressable>
        ) : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message"
          placeholderTextColor={colors.muted}
          style={[styles.input, { flex: 1 }]}
          multiline
          maxLength={2000}
          // On a computer, Enter sends and Shift+Enter makes a new line.
          onKeyPress={(e) => {
            if (Platform.OS !== 'web') return;
            const event = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
            if (event.key === 'Enter' && !event.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Pressable
          onPress={send}
          disabled={!text.trim()}
          style={[styles.roundButton, styles.sendButton, !text.trim() && { opacity: 0.4 }]}
        >
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    listingBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    listingTitle: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '600' },
    listingPrice: { fontSize: 14, color: colors.primary, fontWeight: '800' },
    list: {
      padding: spacing.lg,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    bubble: {
      maxWidth: '80%',
      borderRadius: radius.lg,
      paddingHorizontal: 14,
      paddingVertical: 9,
      gap: 2,
    },
    bubbleMine: {
      alignSelf: 'flex-end',
      backgroundColor: colors.bubbleMine,
      borderBottomRightRadius: 4,
    },
    bubbleTheirs: {
      alignSelf: 'flex-start',
      backgroundColor: colors.bubbleTheirs,
      borderBottomLeftRadius: 4,
    },
    bubbleText: { fontSize: 15, lineHeight: 21, color: colors.text },
    bubbleTime: { fontSize: 10, color: colors.muted, alignSelf: 'flex-end' },
    offer: {
      width: 260,
      maxWidth: '85%',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.primary,
      padding: spacing.md,
      gap: 6,
    },
    offerHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    offerLabel: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.primary },
    offerTime: { fontSize: 10, color: colors.muted },
    offerAmount: { fontSize: 24, fontWeight: '800', color: colors.text },
    offerStatus: { fontSize: 13, fontWeight: '700' },
    offerActions: { flexDirection: 'row', gap: spacing.sm, marginTop: 4 },
    offerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    input: {
      maxHeight: 120,
      backgroundColor: colors.background,
      borderRadius: radius.xl,
      paddingHorizontal: spacing.lg,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
    },
    roundButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendButton: { backgroundColor: colors.primary },
    offerToggle: { backgroundColor: colors.primarySoft },
    offerToggleOn: { backgroundColor: colors.primary },
  });
