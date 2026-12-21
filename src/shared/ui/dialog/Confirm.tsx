import styles from "./Dialog.module.css";
import * as Alert from "@radix-ui/react-alert-dialog";
export function Confirm({
  title,
  body,
  action,
  close,
  confirm,
}: {
  title: string;
  body: string;
  action: string;
  close: () => void;
  confirm: () => void;
}) {
  return (
    <Alert.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Alert.Portal>
        <Alert.Overlay className={styles.shade} />
        <Alert.Content className={styles.dialog}>
          <Alert.Title>{title}</Alert.Title>
          <Alert.Description>{body}</Alert.Description>
          <footer>
            <Alert.Cancel>Cancel</Alert.Cancel>
            <Alert.Action className="danger" onClick={confirm}>
              {action}
            </Alert.Action>
          </footer>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}
