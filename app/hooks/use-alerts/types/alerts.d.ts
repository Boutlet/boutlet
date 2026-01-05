export type ClientNotification = ToJson<Notification> & {
  currentAvatar: ClientAvatar | null;
};
