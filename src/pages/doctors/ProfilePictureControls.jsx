import TemporaryAlert from '../../components/layout/TemporaryAlert.jsx';
import { useEffect, useRef, useState } from 'react';
import { Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, Menu, MenuItem, Stack, Tooltip } from '@mui/material';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useUploadProfilePicture from '../../hooks/useUploadProfilePicture.js';
import useRemoveProfilePicture from '../../hooks/useRemoveProfilePicture.js';

export default function ProfilePictureControls({ picture, name, initials, onUpdated, role = 'Doctor' }) {
  const [anchor, setAnchor] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const upload = useUploadProfilePicture(role);
  const remove = useRemoveProfilePicture(role);
  const saving = useRef(false);
  const pending = upload.isPending || remove.isPending;
  const [fileError, setFileError] = useState('');
  const error = upload.error || remove.error;
  const message = error?.response?.data?.message || error?.message;

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  function close() {
    if (saving.current) return;
    setDialog(null);
    setFile(null);
    setPreview(null);
  }

  function open(kind) {
    setAnchor(null);
    upload.reset();
    remove.reset();
    setFileError('');
    setDialog(kind);
  }

  function handleFileChange(event) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(selected.type)) {
      setFileError('Only JPG, PNG or WEBP images are allowed');
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setFileError('Image size must not exceed 2 MB');
      return;
    }
    setFileError('');
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  async function save() {
    if (saving.current || (dialog === 'upload' && !file)) return;
    saving.current = true;
    try {
      if (dialog === 'upload') await upload.mutateAsync(file);
      else await remove.mutateAsync();
      setDialog(null);
      setFile(null);
      setPreview(null);
      onUpdated();
    } catch {
      // Keep the selected image and dialog available for retry.
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      <Box sx={{ position: 'relative', width: 64, height: 64, flexShrink: 0 }}>
        <Avatar src={picture || undefined} alt={name || role} sx={{ width: 64, height: 64, bgcolor: 'action.selected', color: 'primary.main' }}>{initials || '?'}</Avatar>
        <Tooltip title="Profile picture options">
          <IconButton size="small" aria-label="Profile picture options" aria-haspopup="menu" aria-controls={anchor ? 'profile-picture-menu' : undefined}
            onClick={event => setAnchor(event.currentTarget)}
            sx={{ position: 'absolute', bottom: -4, right: -4, bgcolor: 'background.paper', border: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.selected' } }}>
            <MaterialIcon name="photo_camera" sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </Box>
      <Menu id="profile-picture-menu" anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => open('upload')}>Change Profile Picture</MenuItem>
        {typeof picture === 'string' && picture.trim() !== '' && <MenuItem onClick={() => open('remove')}>Remove Profile Picture</MenuItem>}
      </Menu>
      <Dialog open={dialog !== null} onClose={close} disableEscapeKeyDown={pending} fullWidth maxWidth="sm"
        aria-labelledby="profile-picture-title" slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
        <DialogTitle id="profile-picture-title">{dialog === 'upload' ? 'Change Profile Picture' : 'Remove Profile Picture'}</DialogTitle>
        <DialogContent aria-busy={pending}>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {error && <TemporaryAlert key={Math.max(upload.submittedAt, remove.submittedAt)} severity="error">{typeof message === 'string' && message.trim() ? message : 'Unable to update profile picture. Please try again.'}</TemporaryAlert>}
            {fileError && <TemporaryAlert key={fileError} severity="error">{fileError}</TemporaryAlert>}
            {dialog === 'upload' ? <>
              <Button component="label" variant="outlined" disabled={pending} sx={{ borderRadius: 3 }}>
                Select image
                <input type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="Select profile picture" disabled={pending}
                  style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}
                  onChange={handleFileChange} />
              </Button>
              {preview && <Box component="img" src={preview} alt="Selected profile picture preview" sx={{ width: '100%', maxHeight: 300, objectFit: 'contain', borderRadius: 3 }} />}
            </> : <DialogContentText>Are you sure you want to remove your profile picture?</DialogContentText>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button disabled={pending} onClick={close} sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button variant="contained" color={dialog === 'remove' ? 'error' : 'primary'} disabled={pending || (dialog === 'upload' && !file)} onClick={save}
            startIcon={pending ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ borderRadius: 3 }}>
            {pending ? 'Saving...' : dialog === 'upload' ? 'Save Picture' : 'Remove'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
