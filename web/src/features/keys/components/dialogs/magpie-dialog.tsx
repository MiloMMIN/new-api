/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { useQuery } from '@tanstack/react-query'
import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServerAddress } from '@/hooks/use-server-address'
import { getUserModels } from '@/lib/api'
import { copyToClipboard } from '@/lib/copy-to-clipboard'
import { requireServerSuccess } from '@/lib/server-error-message'

import { buildMagpieURL } from '../../lib/magpie'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  tokenKey: string
  defaultName?: string
}

export function MagpieDialog(props: Props) {
  const { t } = useTranslation()
  const serverAddress = useServerAddress()
  const [name, setName] = useState<string>(props.defaultName || 'ApiProxyFarm')
  const [modelMode, setModelMode] = useState<'all' | 'specific'>('all')
  const [selectedModel, setSelectedModel] = useState<string>('')

  const { data: modelsData } = useQuery({
    queryKey: ['user-models-magpie'],
    queryFn: async () => requireServerSuccess(await getUserModels()),
    enabled: props.open && modelMode === 'specific',
    staleTime: 5 * 60 * 1000,
  })

  const modelOptions = useMemo(() => {
    const items = modelsData?.data ?? []
    return items.map((m) => ({ value: m, label: m }))
  }, [modelsData?.data])

  useEffect(() => {
    if (props.open) {
      setName(props.defaultName || 'ApiProxyFarm')
      setModelMode('all')
      setSelectedModel('')
    }
  }, [props.open, props.defaultName])

  const getURL = () => {
    const models =
      modelMode === 'specific' && selectedModel.trim()
        ? selectedModel
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean)
        : undefined

    return buildMagpieURL({
      name,
      serverAddress,
      apiKey: props.tokenKey,
      models,
    })
  }

  const handleOpenMagpie = () => {
    const url = getURL()
    window.open(url, '_blank')
    toast.success(t('Open Magpie'))
    props.onOpenChange(false)
  }

  const handleCopyLink = async () => {
    const url = getURL()
    const ok = await copyToClipboard(url)
    if (ok) {
      toast.success(t('Copied to clipboard'))
    }
  }

  const handleCopyCLI = async () => {
    const url = getURL()
    const cmd = `magpie import '${url}'`
    const ok = await copyToClipboard(cmd)
    if (ok) {
      toast.success(t('Copied to clipboard'))
    }
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Import to Magpie')}
      contentClassName='sm:max-w-md'
      contentHeight='auto'
      bodyClassName='space-y-4'
      footer={
        <div className='flex w-full items-center justify-between gap-2'>
          <div className='flex items-center gap-1.5'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={handleCopyLink}
              title={t('Copy Link')}
            >
              {t('Copy Link')}
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={handleCopyCLI}
              title={t('Copy CLI')}
            >
              {t('Copy CLI')}
            </Button>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='ghost'
              onClick={() => props.onOpenChange(false)}
            >
              {t('Cancel')}
            </Button>
            <Button type='button' onClick={handleOpenMagpie}>
              {t('Open Magpie')}
            </Button>
          </div>
        </div>
      }
    >
      <div className='space-y-4'>
        <div className='space-y-2'>
          <Label htmlFor='magpie-name'>{t('Provider Name')}</Label>
          <Input
            id='magpie-name'
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder='ApiProxyFarm'
          />
        </div>

        <div className='space-y-2'>
          <Label>{t('Model scope')}</Label>
          <RadioGroup
            value={modelMode}
            onValueChange={(val) => setModelMode(val as 'all' | 'specific')}
            className='flex gap-4'
          >
            <div className='flex items-center gap-2'>
              <RadioGroupItem value='all' id='model-mode-all' />
              <Label htmlFor='model-mode-all' className='cursor-pointer'>
                {t('All models')}
              </Label>
            </div>
            <div className='flex items-center gap-2'>
              <RadioGroupItem value='specific' id='model-mode-specific' />
              <Label htmlFor='model-mode-specific' className='cursor-pointer'>
                {t('Custom model')}
              </Label>
            </div>
          </RadioGroup>
        </div>

        {modelMode === 'specific' && (
          <div className='space-y-2'>
            <Label htmlFor='magpie-model'>{t('Select Model')}</Label>
            <Combobox
              id='magpie-model'
              aria-label={t('Select Model')}
              options={modelOptions}
              value={selectedModel}
              onValueChange={(v) => setSelectedModel(v ?? '')}
              placeholder={t('Select or enter model name')}
              emptyText={t('No models found')}
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
